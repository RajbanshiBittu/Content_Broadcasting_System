import application from "./app.js";
import dotenv from 'dotenv';
import connection from "./src/config/db.config.js";

dotenv.config();

const PORT = process.env.PORT;

application.listen(PORT, () => {
    console.log(`Server is running at localhost:${PORT}`);
})