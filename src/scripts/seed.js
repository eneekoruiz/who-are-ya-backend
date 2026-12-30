import mongoose from 'mongoose';
import League from '../models/League.js';
import Team from '../models/Team.js';
import Player from '../models/Player.js';
import connectDB from '../config/database.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

/** Replaces every league, team and player. Nothing is deleted until all the new data is known to be valid. */
export async function seed(playersData) {
    const leagues = new Map();
    const teams = new Map();

    // League eta Team sortu
    for (const player of playersData) {
        if (!leagues.has(player.leagueId)) {
            leagues.set(player.leagueId, new League({
                id: player.leagueId.toString(),
                name: `League ${player.leagueId}`,
                country: player.nationality || 'Unknown',
                flagUrl: `/images/flags/${player.nationality.replace(/ /g, '_')}.svg`
            }));
        }

        if (!teams.has(player.teamId)) {
            teams.set(player.teamId, new Team({
                id: Number(player.teamId),
                name: `Team ${player.teamId}`,
                leagueId: leagues.get(player.leagueId)._id,
                logoUrl: `/images/leagues/League_${player.leagueId}.png`,
                country: player.nationality || 'Unknown',
                stadium: 'Unknown'
            }));
        }
    }

    // Jokalarien datuak sortu
    const players = playersData.map((player) => new Player({
        id: Number(player.id),
        name: player.name || '',
        birthDate: player.birthdate ? new Date(player.birthdate) : null,
        nationality: player.nationality || '',
        teamId: teams.get(player.teamId)._id,
        leagueId: leagues.get(player.leagueId)._id,
        position: ['GK','DF','MF','FW'].includes(player.position) ? player.position : null,
        number: player.number || null,
        imageUrl: `/images/players/${player.id}.png`
    }));

    const everything = [[League, [...leagues.values()]], [Team, [...teams.values()]], [Player, players]];
    await Promise.all(everything.flatMap(([, docs]) => docs.map((doc) => doc.validate())));

    // Lehengo datuak garbitu eta berriak gorde
    for (const [Model, docs] of everything) {
        await Model.deleteMany({});
        await Model.insertMany(docs);
    }
}

const seedDatabase = async () => {
    try {
        await connectDB(); // DB-ra konektatu

        // JSON datuak irakurri
        const filePath = path.join(process.cwd(), 'public', 'json', 'fullplayers25.json');
        await seed(JSON.parse(fs.readFileSync(filePath)));

        console.log('Database seeded successfully!');
    } catch (error) {
        console.error('Seeding error:', error);
    } finally {
        mongoose.connection.close();
    }
};

if (process.argv[1] === fileURLToPath(import.meta.url)) seedDatabase();
