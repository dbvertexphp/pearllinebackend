import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "./config/db.js";
import Slot from "./model/admin/Slot.js";
import { DEFAULT_SLOTS } from "./controller/admin/adminSlotController.js";

dotenv.config();

async function run() {
  try {
    await connectDB();

    const deleted = await Slot.deleteMany({});
    const inserted = await Slot.insertMany(DEFAULT_SLOTS);

    console.log(
      `Cleared ${deleted.deletedCount} old slots. Inserted ${inserted.length} new slots into 'slots' collection.`,
    );
  } catch (error) {
    console.error("Error seeding slots:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

run();
