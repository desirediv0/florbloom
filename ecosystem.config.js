// Change these two for each client
const APP_NAME = "ecom-dashboard-setup";
const APP_DIR = `/root/${APP_NAME}`;

module.exports = {
  apps: [
    {
      name: `${APP_NAME}-client`,
      cwd: `${APP_DIR}/client`,
      script: 'npm',
      args: 'start',
      env: {
        PORT: 3000,
        NODE_ENV: 'production'
      },
      error_file: `/root/.pm2/logs/${APP_NAME}-client-error.log`,
      out_file: `/root/.pm2/logs/${APP_NAME}-client-out.log`,
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      max_memory_restart: "500M"
    },
    {
      name: `${APP_NAME}-admin`,
      cwd: `${APP_DIR}/front`,
      script: 'npm',
      args: 'run preview',
      env: {
        PORT: 4173,
        NODE_ENV: 'production',
        HOST: '0.0.0.0'
      },
      error_file: `/root/.pm2/logs/${APP_NAME}-admin-error.log`,
      out_file: `/root/.pm2/logs/${APP_NAME}-admin-out.log`,
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      max_memory_restart: "500M"
    },
    {
      name: `${APP_NAME}-server`,
      cwd: `${APP_DIR}/server`,
      script: 'npm',
      args: 'start',
      env: {
        PORT: 4000,
        NODE_ENV: 'production'
      },
      error_file: `/root/.pm2/logs/${APP_NAME}-server-error.log`,
      out_file: `/root/.pm2/logs/${APP_NAME}-server-out.log`,
      log_date_format: "YYYY-MM-DD HH:mm:ss",
      max_memory_restart: "500M"
    },
  ]
};