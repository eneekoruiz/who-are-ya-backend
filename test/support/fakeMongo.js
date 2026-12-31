import net from 'node:net';
import mongoose from 'mongoose';

const { serialize, deserialize } = mongoose.mongo.BSON;
const OP_REPLY = 1;
const OP_QUERY = 2004;
const OP_MSG = 2013;

const same = (a, b) => (a?.equals && b?._bsontype ? a.equals(b) : a === b);

function matches(doc, filter = {}) {
  return Object.entries(filter).every(([field, wanted]) => {
    if (field === '$and') return wanted.every((part) => matches(doc, part));
    const value = doc[field];
    if (wanted instanceof RegExp) return wanted.test(value ?? '');
    if (wanted?.$in) return wanted.$in.some((one) => same(value, one));
    if (wanted?.$regex !== undefined) return new RegExp(wanted.$regex.source ?? wanted.$regex, wanted.$options ?? wanted.$regex.flags).test(value ?? '');
    return same(value, wanted);
  });
}

function project(doc, projection) {
  const fields = Object.entries(projection || {}).filter(([field]) => field !== '_id');
  if (!fields.length) return doc;
  if (fields[0][1]) return Object.fromEntries(['_id', ...fields.map(([field]) => field)].filter((field) => field in doc).map((field) => [field, doc[field]]));
  return Object.fromEntries(Object.entries(doc).filter(([field]) => !fields.some(([gone]) => gone === field)));
}

/**
 * Just enough of a MongoDB server for the real driver and Mongoose to talk to, keeping its data in memory.
 * `asked` holds every command that reached it, how many documents it sent back and how many bytes that took.
 */
export async function startFakeMongo() {
  const collections = {};
  const asked = [];
  const rowsOf = (name) => (collections[name] ??= []);

  const commands = {
    find({ find, filter, sort, limit, projection }) {
      let rows = rowsOf(find).filter((doc) => matches(doc, filter));
      const [[field, way] = []] = Object.entries(sort || {});
      if (field) rows = [...rows].sort((a, b) => (a[field] > b[field] ? 1 : a[field] < b[field] ? -1 : 0) * way);
      if (limit) rows = rows.slice(0, Math.abs(limit));
      return { cursor: { id: 0n, ns: `test.${find}`, firstBatch: rows.map((doc) => project(doc, projection)) } };
    },
    aggregate({ aggregate, pipeline }) {
      const n = rowsOf(aggregate).filter((doc) => matches(doc, pipeline[0]?.$match)).length;
      return { cursor: { id: 0n, ns: `test.${aggregate}`, firstBatch: n ? [{ _id: 1, n }] : [] } };
    },
    insert({ insert, documents }) {
      rowsOf(insert).push(...documents);
      return { n: documents.length };
    },
    delete({ delete: name, deletes }) {
      const before = rowsOf(name).length;
      for (const { q, limit } of deletes) {
        const gone = rowsOf(name).filter((doc) => matches(doc, q)).slice(0, limit || undefined);
        collections[name] = rowsOf(name).filter((doc) => !gone.includes(doc));
      }
      return { n: before - rowsOf(name).length };
    },
    findAndModify({ findAndModify, query, update, remove }) {
      const doc = rowsOf(findAndModify).find((one) => matches(one, query));
      if (doc && remove) collections[findAndModify] = rowsOf(findAndModify).filter((one) => one !== doc);
      else if (doc) Object.assign(doc, update.$set);
      return { value: doc ?? null };
    },
  };

  function answer(command) {
    const [name] = Object.keys(command);
    if (/^(hello|ismaster)$/i.test(name)) {
      return { helloOk: true, ismaster: true, isWritablePrimary: true, maxBsonObjectSize: 16777216, maxMessageSizeBytes: 48000000, maxWriteBatchSize: 100000, minWireVersion: 0, maxWireVersion: 21, ok: 1 };
    }
    const result = { ...commands[name]?.(command), ok: 1 };
    if (commands[name] || name === 'createIndexes') {
      asked.push({ command: name, collection: command[name], documents: result.cursor?.firstBatch.length ?? 0, bytes: serialize(result).length });
    }
    return result;
  }

  function read(message) {
    if (message.readInt32LE(12) === OP_QUERY) return deserialize(message.subarray(message.indexOf(0, 20) + 9));
    const command = {};
    for (let at = 20; at < message.length;) {
      if (message[at] === 0) {
        const size = message.readInt32LE(at + 1);
        Object.assign(command, deserialize(message.subarray(at + 1, at + 1 + size)), command);
        at += 1 + size;
      } else {
        const end = at + 1 + message.readInt32LE(at + 1);
        const nameEnd = message.indexOf(0, at + 5);
        const documents = (command[message.toString('utf8', at + 5, nameEnd)] = []);
        for (let next = nameEnd + 1; next < end; next += message.readInt32LE(next)) documents.push(deserialize(message.subarray(next, next + message.readInt32LE(next))));
        at = end;
      }
    }
    return command;
  }

  function reply(message, document) {
    const body = Buffer.from(serialize(document));
    const legacy = message.readInt32LE(12) === OP_QUERY;
    const head = Buffer.alloc(legacy ? 36 : 21);
    head.writeInt32LE(head.length + body.length, 0);
    head.writeInt32LE(message.readInt32LE(4), 8);
    head.writeInt32LE(legacy ? OP_REPLY : OP_MSG, 12);
    if (legacy) head.writeInt32LE(1, 32);
    return Buffer.concat([head, body]);
  }

  const sockets = new Set();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket)).on('error', () => {});
    let pending = Buffer.alloc(0);
    socket.on('data', (data) => {
      pending = Buffer.concat([pending, data]);
      while (pending.length >= 4 && pending.length >= pending.readInt32LE(0)) {
        const message = pending.subarray(0, pending.readInt32LE(0));
        pending = pending.subarray(message.length);
        socket.write(reply(message, answer(read(message))));
      }
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  return {
    uri: `mongodb://127.0.0.1:${server.address().port}/test`,
    asked,
    collections,
    stop() {
      for (const socket of sockets) socket.destroy();
      return new Promise((resolve) => server.close(resolve));
    },
  };
}
