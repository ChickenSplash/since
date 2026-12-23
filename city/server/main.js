import { serve } from './server.js';

const { PORT = 3400, ORIGINS = 'null,http://localhost:8123' } = process.env;     // null: a page opened from disk
const { stop } = serve({ port: Number(PORT), origins: ORIGINS.split(',') });
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { stop(); setTimeout(() => process.exit(0), 300); });
