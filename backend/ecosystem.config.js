// PM2 process config for the mektumu.com agency API.
// Start with:  pm2 start ecosystem.config.js  &&  pm2 save
module.exports = {
  apps: [
    {
      name: 'mektumu-api',
      script: 'server.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '300M',
      // Loads variables from the .env file in this folder:
      env_file: '.env',
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
