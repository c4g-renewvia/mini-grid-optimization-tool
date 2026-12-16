# Mini-Grid Optimization Tool

The **Mini-Grid Optimization Tool** is a full-stack web application designed to help engineers and planners optimize mini-grid network designs.
The mini-grid layout problem is a challenging NP-hard combinatorial optimization problem that involves connecting a set of nodes
(representing households, businesses, or other terminal/demand points) to a power source with a cost-effective network of poles and lines.

### Terminology:

- Terminal Node: A point that requires power (e.g., a household or business).
- Pole Node: A point that power can travel through (e.g., a transformer or substation).
- Source Node: A point that provides power (e.g., a generator or main grid connection). A network has exactly one source; the solvers are designed for a single power source, so solving and the network check report an error if there is more than one.
- Edge: A connection between nodes that can be either low-voltage (up to 30m) or high-voltage (up to 50m), with different costs.

### Current Problem Constraints

- Maximum length of wire between poles (e.g., 30m for low-voltage lines, 50m for high-voltage lines)
- Maximum length of wire between poles and terminal nodes (e.g., 20m)
- Terminal Nodes are sink nodes (no wires allowed between terminal nodes)

The length limits are editable in the app. They are saved with each mini-grid and restored when it is loaded.

---

## Core Concepts

This tool provides an intuitive interface for defining nodes and visualizing network topologies, along with powerful backend solvers to find optimal or near-optimal solutions.

It is built around 2 core concepts:

### Plug-and-Play:

Allows users to:

- Switch between different optimization algorithms to compare results and cost
- Contribute algorithmic solutions of their own to the project

### Human in the Loop:

Allows users to:

- Visually review and analyze the optimization results
- Manipulate network nodes directly on the map to test "what-if" scenarios and see real-time cost updates
- Rerun optimization algorithms to update results
- Export and import network data for future optimization runs
- Save and revisit previous optimization runs

## Key Features

- **Interactive Map Interface**: Place and manage nodes directly on Google Maps.
- **Advanced Optimization Solvers**: Multiple algorithms including MST, Steiner Tree approximations, and Local Optimization.
- **Cost Analysis**: Real-time cost breakdown based on poles, low-voltage lines, and high-voltage lines.
- **Data Management**: Import/Export node data via CSV, KML and Excel; save and revisit previous optimization runs.
- **Saved Mini-Grids**: Signed-in users can save up to 10 runs. Each card shows terminals, poles, total wire length, cost and the length constraints, which are restored on load.
- **Guided Onboarding**: A welcome tour, a solver guide, and an offer to load example data.
- **Undo/Redo**: Full edit history for node and edge changes.
- **Progressive Web App (PWA)**: Installable on mobile and desktop with offline support.

---

## Optimization Solvers

The tool includes several pluggable solvers located in `backend/mini_grid_solver/solvers/`:

- **MST Solver**: Uses Minimum Spanning Tree to connect all nodes with minimal total length.
- **Simple Algorithm Steiner Solver**: Groups terminals into clusters around anchor terminals, connects one pole per cluster to its terminals, joins those poles to the source with a minimum spanning tree, then splits overlong edges to meet the length limits.
- **Disk-Based Steiner Solver**: Optimizes network topology based on disk geometry constraints.
- **Local Optimization**: A post-processing step that refines existing solutions to further minimize costs.

---

## Project Architecture

To enable the above concepts, the tool provides a modular system with 2 components:

1. A geographical Google Maps based interface to define and manipulate nodes and visualize network topologies.
2. A python based backend implementing optimization algorithms to find the most cost-effective network topology.

- **Frontend**: Next.js 16 (React 19, TypeScript, Tailwind CSS, Shadcn UI)
- **Backend API**: FastAPI (Python 3.13)
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: NextAuth.js (Google OAuth)
- **Validation**: Zod schemas for API request bodies
- **Optimization**: NetworkX, SciPy, Shapely, Scikit-learn

For more details, see [ARCHITECTURE.md](docs/ARCHITECTURE.md) and [architecture.png](docs/architecture.png).

---

## Getting Started

### Prerequisites

Before you begin, ensure you have the following installed:

- [Node.js](https://nodejs.org/) (v24 or higher)
- [pnpm](https://pnpm.io/) (v10 or higher)
- [Python](https://www.python.org/) (v3.13 or higher)
- [Docker](https://www.docker.com/) (for database and local containerized execution)
- [Make](https://www.gnu.org/software/make/) (optional, for simplified setup)

### Environment Setup

1. Clone the repository:

   ```bash
   git clone https://github.com/c4g-renewvia/mini-grid-optimization-tool.git
   cd mini-grid-optimization-tool
   ```

2. Create a `.env` file in the root directory. You can use `example.env` as a template. You will need the following API keys:
   - `AUTH_GOOGLE_ID`: [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
   - `AUTH_GOOGLE_SECRET`: [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
   - `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`: [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`: [VAPID Key Generator](https://knock.app/tools/vapid-key-generator)
   - `VAPID_PRIVATE_KEY`: [VAPID Key Generator](https://knock.app/tools/vapid-key-generator)

   Enable **Maps JavaScript API** and **Places API (New)** in the Google Cloud project for your Maps key. The location search uses Google Maps' `PlaceAutocompleteElement`, which requires Places API (New).

   Personal Maps API keys saved through the account menu are encrypted in the database
   using `MAPS_KEY_ENCRYPTION_SECRET`, or `AUTH_SECRET` when no dedicated secret is set.
   Keep the effective secret stable across restarts, deployments, and all server instances.
   Adding or changing `MAPS_KEY_ENCRYPTION_SECRET` for existing data requires re-saving
   personal keys unless it has the same value as the secret previously used.
   If a saved key cannot be decrypted, it is preserved and an error is shown; restore
   the original secret or save the API key again. Keys deleted by older versions
   must be saved again.

   Other variables: `DATABASE_URL`, `AUTH_SECRET` and `NEXTAUTH_URL` (see `example.env`), and `BACKEND_URL` (the solver API, see below). Environment access goes through `src/lib/env.ts`; in production the server refuses to start without `DATABASE_URL`.

   (Note: No environment variables are required for Docker Deployment)

### Local Development

#### 1. Frontend & Database

Install Node dependencies and initialize the database:

```bash
pnpm install
pnpm run init # Starts Docker, applies Prisma migrations, and seeds the DB
```

Start the development server:

```bash
pnpm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the app.

Other useful scripts:

```bash
pnpm test         # unit and component tests (node:test + Testing Library)
pnpm lint         # ESLint (console.* is an error; use src/lib/logger.ts)
pnpm format       # Prettier check (format:fix to write)
npx tsc --noEmit  # type check
```

CI runs the type check, lint and tests on every push and pull request.

After pulling changes that add a Prisma migration, apply it with `pnpm exec prisma migrate deploy` (the Docker setup does this on start). The build only runs `prisma generate`, so hosted databases must be migrated separately. Offline mode uses `prisma db push` instead.

#### 2. Backend (Optimization Solver)

The backend is a FastAPI server located in the `/backend` directory.

```bash
cd backend
pip install -e .
uvicorn server:app --reload --port 8000
```

### Hosted Solver Backend

The browser calls same-origin `/api/solver/*` endpoints. Next.js forwards these
requests to the Python API using the server-only `BACKEND_URL` environment variable.
For Vercel, deploy the FastAPI backend to a publicly reachable HTTPS service, set
`BACKEND_URL` to that service's base URL in the Vercel project settings, and redeploy.
The Next.js deployment does not start the Python backend.

Do not set the hosted backend URL to `localhost`: that would refer to the Vercel
server, not your development computer. Local development and offline mode default
to `http://localhost:8000`; Docker's local profile uses `http://backend-local:8000`.
Production requires an explicit `BACKEND_URL` and reports a configuration error
when it is missing. Solver requests are subject to the hosting provider's function
duration limits.

---

## Running with Docker

Install and run Docker Compose (V2.X+) (Desktop). [Docker Compose](https://docs.docker.com/compose/install) is required for local development.

Copy `example.env` to `.env`.

```bash
# Using Make
make

# OR Using Docker Compose directly
docker compose --profile local up -d --build
```

Access the tool at [http://localhost:3000](http://localhost:3000).

---

## Running Offline (No Docker, No PostgreSQL)

The tool can also run in offline mode using a local SQLite database instead of PostgreSQL. No Docker, no Google OAuth credentials, and no internet connection (beyond Google Maps tile fetches) are required. There are three ways to run offline, depending on your audience:

### 1. Developer Mode

For developers with Node.js and Python already installed. Runs directly from the source tree.

**Prerequisites**: Node.js 24+, pnpm 10+, Python 3.13+, [uv](https://github.com/astral-sh/uv)

```bash
pnpm run offline:init   # Prompts for Google Maps API key, sets up SQLite DB
make offline             # Starts solver + Next.js dev server
```

Open [http://localhost:3000](http://localhost:3000). To switch back to the standard Postgres workflow, delete `.env.local` and run `pnpm exec prisma generate` against the default schema.

### 2. Standalone Bundle

For non-developers on Linux or macOS who have Node.js installed but not Python or Docker. Distributed as a `.zip` from GitHub Releases.

**Prerequisites**: Node.js 24+

```bash
unzip minigrid-tool-<platform>.zip
cd minigrid-tool
./setup.sh    # Prompts for Google Maps API key
./start.sh    # Starts solver binary + Next.js standalone server
```

The solver runs as a self-contained binary (PyInstaller); no Python installation needed on the host. User data (saved grid runs) is stored in an OS-managed directory and persists across updates.

### 3. Desktop App (Electron)

For end users on macOS, Windows, or Linux. No prerequisites.

Download the `.dmg` (macOS), `.exe` (Windows), or `.AppImage` (Linux) from GitHub Releases. On first launch the app prompts for a Google Maps API key. Google OAuth sign-in is optional and can be configured in the setup screen or later via the Settings menu.

**Notes**:

- macOS: The app is unsigned. Right-click > Open > click through the Gatekeeper warning on first launch.
- Windows: Click "More info" > "Run anyway" to dismiss the SmartScreen warning.
- There is no auto-updater. Download a new release to update.

---

## Technologies Used

- **Frameworks**: [Next.js](https://nextjs.org/), [FastAPI](https://fastapi.tiangolo.com/)
- **UI/UX**: [Tailwind CSS](https://tailwindcss.com/), [Shadcn UI](https://ui.shadcn.com/), [Lucide Icons](https://lucide.dev/)
- **Database**: [PostgreSQL](https://www.postgresql.org/), [Prisma](https://www.prisma.io/)
- **State & Auth**: [NextAuth.js](https://authjs.dev/), [React Context](https://react.dev/learn/passing-data-deeply-with-context)
- **DevOps**: [Docker](https://www.docker.com/), [GitHub Actions](https://github.com/features/actions), [Nginx](https://nginx.org/)
- **Testing**: Node's built-in test runner, [Testing Library](https://testing-library.com/), [jsdom](https://github.com/jsdom/jsdom), [Zod](https://zod.dev/)
- **Libraries**: [NetworkX](https://networkx.org/), [Shapely](https://shapely.readthedocs.io/), [SciPy](https://scipy.org/), [Pandas](https://pandas.pydata.org/)

---

# Team Members - Georgia Tech C4G

## Fall 2026

- Cody Kesler

## Spring 2026

- Cody Kesler
- Harry Li
- Haden Sangree
- Emily Thomas
- Mlen-Too Wesley


## License

GPL License. See [LICENSE](LICENSE) for details.
