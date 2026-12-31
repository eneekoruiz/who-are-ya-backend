import Player from '../models/Player.js';
import Team from '../models/Team.js';
import { forget, remembered } from '../utils/memory.js';

const FILTERS = ['name', 'team', 'position', 'number', 'nationality', 'sortBy', 'order', 'limit'];
const SORTABLE = new Set(['id', 'name', 'nationality', 'position', 'number']);

/** Finds the text anywhere, taking it literally: a stray "(" is not a broken pattern. */
const containing = (text) => ({ $regex: String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' });

async function findPlayers({ name, team, position, number, nationality, sortBy, order, limit }) {
  const filter = {};
  if (name) filter.name = containing(name);
  if (nationality) filter.nationality = containing(nationality);
  if (team) {
    const teamDoc = await Team.findOne({ name: containing(team) }).select('_id').lean();
    if (!teamDoc) return [];
    filter.teamId = teamDoc._id;
  }
  if (position) filter.position = position;
  if (number) filter.number = Number(number);

  const query = Player.find(filter);
  if (SORTABLE.has(sortBy)) query.sort({ [sortBy]: order === 'desc' ? -1 : 1 });
  if (Number(limit) > 0) query.limit(Math.floor(Number(limit)));
  return query.populate('teamId', 'name').populate('leagueId', 'name').lean();
}

export const getPlayers = async (req, res) => {
  try {
    const asked = Object.fromEntries(FILTERS.map((filter) => [filter, req.query[filter]]));
    res.json(await remembered(`players:${JSON.stringify(asked)}`, () => findPlayers(asked)));
  } catch (error) {
    console.error('Error fetching players:', error);
    res.status(500).json({ message: 'Error fetching players' });
  }
};

export const getPlayerById = async (req, res) => {
  const player = await Player.findById(req.params.id);
  if (!player) {
    return res.status(404).json({ message: 'Player not found' });
  }
  res.json(player);
};

export const createPlayer = async (req, res) => {
  try {
    const lastPlayer = await Player.findOne().sort({ id: -1 }).select('id').lean();
    req.body.id = lastPlayer ? lastPlayer.id + 1 : 1;

    console.log('CREATE PLAYER BODY:', req.body);

    const player = new Player(req.body);
    await player.save();
    forget();

    res.status(201).json(player);
  } catch (error) {
    console.error('CREATE PLAYER ERROR:', error.message);
    res.status(500).json({ message: error.message });
  }
};


export const updatePlayer = async (req, res) => {
  const player = await Player.findByIdAndUpdate(
    req.params.id,
    req.body,
    { new: true }
  );
  forget();
  if (!player) {
    return res.status(404).json({ message: 'Player not found' });
  }
  res.json(player);
};

export const deletePlayer = async (req, res) => {
  await Player.findByIdAndDelete(req.params.id);
  forget();
  res.json({ message: 'Player deleted' });
};