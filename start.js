const { spawn } = require('child_process');
const path = require('path');

console.log('🚀 Starting OnboardAI Application...\n');

// Start backend server
console.log('📡 Starting backend server...');
const backend = spawn('node', ['server/index.js'], {
  stdio: 'inherit',
  shell: true
});

// Wait a moment for backend to start
setTimeout(() => {
  console.log('\n🎨 Starting frontend development server...');
  
  // Start frontend server
  const frontend = spawn('npm', ['start'], {
    cwd: path.join(__dirname, 'client'),
    stdio: 'inherit',
    shell: true
  });

  // Handle process termination
  process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down OnboardAI...');
    backend.kill();
    frontend.kill();
    process.exit(0);
  });

}, 2000);

console.log('\n✅ OnboardAI is starting up!');
console.log('🌐 Frontend will be available at: http://localhost:3000');
console.log('📡 Backend API will be available at: http://localhost:5000');
console.log('\n📝 Demo Credentials:');
console.log('   Admin: admin@onboardai.com / admin123');
console.log('   HR: hr@onboardai.com / hr123');
console.log('   Manager: manager@onboardai.com / manager123');
console.log('   Employee: employee@onboardai.com / employee123');
console.log('\n⚡ Press Ctrl+C to stop the application');
