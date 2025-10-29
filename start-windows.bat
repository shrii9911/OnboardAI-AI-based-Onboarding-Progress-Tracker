@echo off
echo Starting Onboarding AI application...

echo Installing server dependencies...
cd server
call npm install
cd ..

echo Installing client dependencies...
cd client
call npm install
cd ..

echo Starting server and client...
start cmd /k "cd server & node index.js"
timeout /t 5
start cmd /k "cd client & npm start"

echo Onboarding AI is starting!
echo Server: http://localhost:5000
echo Client: http://localhost:3000
echo.
echo Default login: admin@example.com / password123