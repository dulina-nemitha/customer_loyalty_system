import { createApiApp } from './app.ts';

const PORT = Number(process.env.PORT || 3001);
const app = createApiApp();

app.listen(PORT, () => {
  console.log(`Wallet Club API running on http://localhost:${PORT}`);
});
