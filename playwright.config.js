export default {
  use: { baseURL: "http://127.0.0.1:3190" },
  webServer: {
    command: "node server.js",
    env: { PORT: "3190", DB: ":memory:" },
    url: "http://127.0.0.1:3190",
  },
};
