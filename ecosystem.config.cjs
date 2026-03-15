// PM2 process manager configuration
// Usage: pm2 start ecosystem.config.cjs
module.exports = {
  apps: [
    {
      name: "companion-platform",
      script: "server/index.cjs",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        FRONTEND_DIST: "./public",
      },
    },
  ],
};
