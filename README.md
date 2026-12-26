# Space Mystery — online multiplayer browser game

A starter 3D social-deduction game for 2–4 players. It includes:
- 3D spaceship room (Three.js)
- Room creation and 5-character join codes
- Live player positions via Socket.IO
- Host start, secret crew/impostor roles
- Shared task progress and emergency meetings/voting

## Run locally
1. Install Node.js 18 or newer.
2. Open a terminal in this folder.
3. Run `npm install`
4. Run `npm start`
5. Open http://localhost:3000

To test multiplayer on one computer, open the URL in multiple browser tabs.

## Play online with friends
The server must be deployed to a Node.js host that supports WebSockets (for example, Render, Railway, or a VPS).
- Set the start command to `npm start`.
- Deploy the whole folder/repository.
- Share the deployed HTTPS URL with friends.
- One player creates a room and shares the 5-character code.

This ZIP is the game source, not an already-hosted public server. It needs deployment before friends on different networks can join.

## Controls
- Move: WASD or arrow keys
- Do task: button
- Call meeting: button
- During a meeting: vote for another player

## Current prototype limits
This is a playable multiplayer prototype, not a full commercial game. Tasks are shared progress buttons; voting resolves immediately rather than using a timed discussion/vote phase. The impostor role is assigned privately, but advanced impostor actions, chat, accounts, persistent stats, and anti-cheat are not included.
