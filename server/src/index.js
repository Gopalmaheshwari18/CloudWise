import { createApp } from './app.js';
import { connectToDatabase } from './config/db.js';
import { env } from './config/env.js';

const app = createApp();

app.listen(env.port, () => {
  console.log(`CloudWise server listening on http://localhost:${env.port}`);
  // Connect asynchronously so server startup and /health never block if MongoDB is unavailable
  void connectToDatabase();
});
