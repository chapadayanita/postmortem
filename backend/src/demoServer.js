/**
 * Convenience local demo server using mongodb-memory-server.
 * Lets reviewers run the full application without installing MongoDB locally.
 * For production / real persistence, configure MONGODB_URI in backend/.env and run `npm run dev`.
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const { connectDB } = require('./config/db');
const { createApp } = require('./app');
const Incident = require('./models/Incident');
const { sampleIncidents } = require('./seed');

const PORT = Number(process.env.PORT) || 5000;

function getMemoryServerOptions() {
  const localBinDir = path.join(__dirname, '../node_modules/mongodb-memory-server/mongodb-binaries');
  if (fs.existsSync(localBinDir) && fs.readdirSync(localBinDir).length > 0) {
    return { binary: { downloadDir: localBinDir } };
  }
  return {};
}

async function startDemoServer() {
  const mongod = await MongoMemoryServer.create(getMemoryServerOptions());
  const uri = mongod.getUri();

  await connectDB(uri);
  await Incident.insertMany(sampleIncidents);
  console.log(`In-memory MongoDB started & seeded with ${sampleIncidents.length} sample incidents.`);

  const app = createApp();
  const server = app.listen(PORT, () => {
    console.log(`PostMortem DEMO API running on http://localhost:${PORT}`);
    console.log('Note: Data is stored in memory and resets when the server stops.');
  });

  const shutdown = async () => {
    server.close();
    await mongoose.disconnect();
    await mongod.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startDemoServer().catch((err) => {
  console.error('Failed to start demo server:', err);
  process.exit(1);
});
