"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const dotenv_1 = __importDefault(require("dotenv"));
const cors_1 = __importDefault(require("cors"));
dotenv_1.default.config();
// IMPORTANT: use the Sequelize instance from models/index.js
// This ensures a single source of truth for the DB connection.
const models_1 = require("./models");
const auth_routes_1 = __importDefault(require("./routes/auth.routes"));
const students_routes_1 = __importDefault(require("./routes/students.routes"));
const teachers_routes_1 = __importDefault(require("./routes/teachers.routes"));
const institutions_routes_1 = __importDefault(require("./routes/institutions.routes"));
const analytics_routes_1 = __importDefault(require("./routes/analytics.routes"));
const app = (0, express_1.default)();
app.use((0, cors_1.default)());
app.use(express_1.default.json());
// ROUTES (TS-based routers mounted under /api)
app.use('/api/auth', auth_routes_1.default);
app.use('/api/students', students_routes_1.default);
app.use('/api/teachers', teachers_routes_1.default);
app.use('/api/institutions', institutions_routes_1.default);
app.use('/api', analytics_routes_1.default);
const PORT = process.env.PORT || 5000;
(async () => {
    try {
        await models_1.sequelize.authenticate();
        console.log('MySQL Connected successfully');
        // Sync DB in development (remove in production)
        await models_1.sequelize.sync({ alter: true });
        app.listen(PORT, () => {
            console.log(`Server running at http://localhost:${PORT}`);
        });
    }
    catch (err) {
        console.error('Failed to start server:', err);
    }
})();
