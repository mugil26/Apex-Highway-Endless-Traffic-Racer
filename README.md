# Apex Highway – Endless Traffic Racer

## Project Overview

Apex Highway is an interactive endless highway traffic racing game developed using HTML5, CSS3, JavaScript, and Node.js. The game provides an exciting racing experience where players drive through a four-lane highway, avoid traffic, overtake vehicles, collect coins, and use nitro boosts to achieve higher scores.

The project combines browser-based game development, real-time game mechanics, vehicle customization, sound effects, player statistics, and backend data persistence. It also includes an interactive garage and settings dashboard that allows players to unlock vehicles, customize car colors, and adjust gameplay preferences.

The game is designed to support both desktop and mobile devices with keyboard and touch-based controls.

## Live Demo

**Play the game online:**

[Apex Highway – Play Now](https://mapexhighway.netlify.app/)

## Technologies Used

- **HTML5:** Used to structure the game interface and Canvas rendering area.
- **CSS3:** Used for responsive layouts, styling, animations, and visual effects.
- **JavaScript:** Core programming language used to implement game mechanics and interactions.
- **HTML5 Canvas:** Used for rendering the highway, player vehicles, traffic, coins, and game animations.
- **Node.js:** Used to develop the backend server and handle player data.
- **Web Audio API:** Used to generate game sound effects such as acceleration, coin collection, nitro boost, and collisions.
- **JSON:** Used for storing player profiles and game-related information.
- **Git & GitHub:** Used for version control and project management.
- **Netlify:** Used to host the live game website.

## Key Features

- Endless four-lane highway racing gameplay.
- Real-time vehicle movement and traffic generation.
- Multiple racing cars with different performance characteristics.
- Interactive vehicle garage and car unlocking system.
- Vehicle color customization.
- Nitro boost system for increased speed.
- Coin collection and reward system.
- Dynamic traffic movement and lane-changing behavior.
- Overtake tracking and near-miss detection.
- Real-time score and distance calculation.
- Multiple difficulty modes and customizable difficulty settings.
- Interactive sound effects using Web Audio API.
- Player statistics and best-score tracking.
- Persistent player profiles and game progress.
- Customizable keyboard controls.
- Mobile-friendly touch controls.
- Responsive user interface for desktop and mobile devices.
- Game pause and resume functionality.
- Backend synchronization for player progress and settings.

## Game Mechanics

The game includes several interactive mechanics to provide an engaging racing experience:

- **Traffic Avoidance:** Avoid collisions with vehicles moving across the highway.
- **Nitro Boost:** Activate the dash boost to temporarily increase vehicle speed.
- **Coin Collection:** Collect coins while driving to unlock additional vehicles.
- **Overtaking:** Pass traffic vehicles to increase the score.
- **Near Miss:** Pass close to other vehicles without colliding to earn bonus points.
- **Difficulty Progression:** Traffic speed and density increase according to the selected difficulty and driving distance.
- **Vehicle Performance:** Different vehicles have their own speed, handling, and boost characteristics.

## Player Statistics

The game tracks various performance statistics, including:

- Current score
- Best score
- Total distance travelled
- Coins collected
- Total overtakes
- Near misses
- Total number of racing sessions
- Total driving time

These statistics help players monitor their racing performance and improve their gameplay.

## Vehicle Customization

The game includes an interactive garage system where players can:

- Browse available racing vehicles.
- Unlock new cars using collected coins.
- Select and equip unlocked vehicles.
- Customize vehicle paint colors.
- View vehicle performance statistics.
- Manage their selected racing vehicle.

## Controls

### Desktop Controls

- Keyboard controls for steering and vehicle movement.
- Throttle for acceleration.
- Brake for reducing speed.
- Shift key for nitro boost.
- Escape key for pausing the game.

### Mobile Controls

- Touch-based left and right steering.
- On-screen acceleration button.
- On-screen brake button.
- On-screen nitro boost button.
- Customizable mobile control layouts.

## Backend and Data Management

The project uses a Node.js backend to manage player information and game progress.

The backend provides functionality for:

- Retrieving player profiles.
- Recording completed racing sessions.
- Updating player settings.
- Unlocking and equipping vehicles.
- Saving vehicle customization preferences.
- Tracking player statistics.
- Resetting player profiles.
- Synchronizing game progress.

Player information is maintained using JSON-based file storage with persistent updates.

## Project Files

- `server.js` – Node.js backend server and API implementation.
- `package.json` – Project configuration, dependencies, and execution scripts.
- `public/index.html` – Main game interface and HTML structure.
- `public/styles.css` – Game styling and responsive design.
- `public/js/game.js` – Core racing mechanics, traffic generation, collision detection, and scoring.
- `public/js/main.js` – Main application logic, user interactions, garage, and settings.
- `public/js/cars.js` – Vehicle rendering and visual components.
- `public/js/cars-data.js` – Vehicle catalog, customization options, and default player profile.
- `public/js/audio.js` – Game sound effects and Web Audio API implementation.
- `public/js/storage.js` – Player data storage and backend synchronization.
- `public/data/db.json` – JSON-based player data storage.
- `tests/api.test.js` – Backend API automated tests.
- `tests/store-and-sync.test.js` – Storage and synchronization tests.

## How to Run the Project

### 1. Prerequisites

Install the following before running the project:

- Node.js 18 or higher
- npm
- A modern web browser

### 2. Navigate to the Project Directory

```bash
cd traffic-racer
```

### 3. Start the Application

```bash
npm start
```

### 4. Open the Application

Open your browser and visit:

```text
http://localhost:3000
```

### 5. Run Automated Tests

Execute the following command to run the backend API tests:

```bash
npm test
```

## Dashboard and Game Interface

The game interface provides an interactive racing environment with a four-lane highway, player vehicle, moving traffic, coins, and real-time performance indicators.

The garage and settings interfaces allow players to customize their vehicles, adjust gameplay difficulty, and configure their controls and audio preferences.

## Project Objective

The main objective of this project is to develop an interactive browser-based racing game that combines real-time game development, JavaScript programming, Canvas rendering, backend integration, and responsive user interface design.

It demonstrates how web technologies can be used to build an engaging gaming experience with persistent player progress and customizable gameplay features.

## Final Conclusion

The Apex Highway – Endless Traffic Racer project successfully demonstrates the development of a complete browser-based racing game using HTML5 Canvas, CSS3, JavaScript, and Node.js.

The project integrates multiple game mechanics, including traffic avoidance, vehicle customization, nitro boosting, coin collection, collision detection, and real-time score tracking.

The integration of a Node.js backend provides persistent player profiles, game statistics, vehicle management, and settings synchronization. Additionally, responsive desktop and mobile controls make the game accessible across different devices.

Overall, this project demonstrates practical knowledge of frontend development, backend programming, game logic implementation, API integration, and interactive web application development.

## Live Website

**[ Play Apex Highway – Endless Traffic Racer](https://mapexhighway.netlify.app/)**


