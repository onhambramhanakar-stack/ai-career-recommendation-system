import app from './app.js';
import { env } from './config/env.js';

app.listen(env.port, () => {
  console.log(`[CareerAtlas API] Listening on http://127.0.0.1:${env.port}`);
});
