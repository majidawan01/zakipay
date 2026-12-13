// Production entry point: one process serves the built client and the API.
// NODE_ENV must be set before Express and the config are loaded.
process.env.NODE_ENV = 'production';
await import('./index.js');
