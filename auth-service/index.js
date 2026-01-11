const express = require('express');
const jwt = require('jsonwebtoken');
const Consul = require('consul');
const { v4: uuidv4 } = require('uuid');
const ip = require('ip');

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const SERVICE_NAME = 'auth-service';
const INSTANCE_ID = `${SERVICE_NAME}-${uuidv4()}`;

const users = [];

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_ISSUER = process.env.JWT_ISSUER;
const CONSUL_HOST = process.env.CONSUL_HOST;

const consul = new Consul({ host: CONSUL_HOST, port: 8500 });

app.get('/health', (req, res) => res.json({ status: 'UP' }));

app.post('/signup', (req, res) => {
    const { username, password } = req.body;
    if (users.find(u => u.username === username)) return res.status(400).json({ message: "User exists" });
    users.push({ username, password });
    console.log(`User registered: ${username}`);
    res.json({ message: "User registered successfully" });
});

app.post('/login', (req, res) => {
    const { username, password } = req.body;
    const user = users.find(u => u.username === username && u.password === password);
    
    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    const token = jwt.sign({ sub: username, iss: JWT_ISSUER }, JWT_SECRET, { expiresIn: '1h' });
    
    res.json({ token });
});

app.listen(PORT, () => {
    console.log(`${SERVICE_NAME} listening on ${PORT}`);
    
    // Register with Consul
    const details = {
        name: SERVICE_NAME,
        address: ip.address(),
        port: Number(PORT),
        id: INSTANCE_ID,
        check: {
            http: `http://${ip.address()}:${PORT}/health`,
            interval: '10s'
        }
    };
    consul.agent.service.register(details, err => {
        if (err) console.error("Consul Error:", err);
        else console.log("Registered with Consul");
    });
});

process.on('SIGINT', () => {
    consul.agent.service.deregister(INSTANCE_ID, () => process.exit());
});
