module.exports = {
  apps: [{
    name: 'greedhunteracademy-backend',
    script: 'dist/server.js',
    instances: 'max', // Use all available CPU cores
    exec_mode: 'cluster', // Cluster mode for production
    env: {
      NODE_ENV: 'development',
      PORT: 5000,
    },
    env_production: {
      NODE_ENV: 'production',
      PORT: 5000,
    },
    // Logging
    error_file: './logs/pm2-error.log',
    out_file: './logs/pm2-out.log',
    log_file: './logs/pm2-combined.log',
    time: true,
    // Restart policies
    max_memory_restart: '1G',
    restart_delay: 4000,
    // Health checks
    health_check: {
      enabled: true,
      max_restarts: 5,
      min_uptime: '10s'
    },
    // Environment variables
    env_file: '.env',
  }],

  // Deployment configuration
  deploy: {
    production: {
      user: 'node',
      host: 'your-server.com',
      ref: 'origin/main',
      repo: 'git@github.com:your-org/greedhunteracademy-backend.git',
      path: '/var/www/greedhunteracademy-backend',
      'pre-deploy-local': '',
      'post-deploy': 'npm install && npm run build && pm2 reload ecosystem.config.js --env production',
      'pre-setup': ''
    }
  }
};
