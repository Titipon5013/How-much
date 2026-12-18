import { createApp } from "./app";
import { loadConfig } from "./config";

const config = loadConfig();
const app = createApp({ config });

console.info(`[HOW MUCH API] running on http://localhost:${config.port}`);

export default {
  port: config.port,
  fetch: app.fetch,
};
