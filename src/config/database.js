import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('MongoDB connected successfully');
    } catch (error) {
        console.error('MongoDB connection error:', error);
        process.exit(1);
    }
};

/** A paused cluster can take days to come back: ask again after 15 s, then 30, 60… and every 5 minutes from there. */
export const retryDelay = (attempt) => Math.min(15_000 * 2 ** attempt, 5 * 60_000);

export default connectDB;
