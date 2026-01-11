const express = require('express');
const Consul = require('consul');
const { v4: uuidv4 } = require('uuid');
const ip = require('ip');

const app = express();
const PORT = process.env.PORT || 3000;
const SERVICE_NAME = 'data-service';
const INSTANCE_ID = `${SERVICE_NAME}-${uuidv4()}`;

const consul = new Consul({ host: process.env.CONSUL_HOST, port: 8500 });

app.get('/health', (req, res) => res.json({ status: 'UP' }));

app.get('/protected-data', (req, res) => {
    res.json({
        data: "CONFIDENTIAL DATA: JWT.",
        served_by: INSTANCE_ID
    });
});

app.listen(PORT, () => {
    console.log(`${SERVICE_NAME} listening on ${PORT}`);
    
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
