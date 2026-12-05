const app = require('./app');

const port = Number(process.env.PORT) || 3000;

app.listen(port, () => {
  console.log(`Weather Station is listening on http://localhost:${port}`);
});