export const log = (level, message, data = null) => {
    const timestamp = new Date().toISOString();
    const logEntry = `[${timestamp}] [${level}] ${message}`;
    
    if (data) {
        console.log(logEntry, JSON.stringify(data, null, 2));
    } else {
        console.log(logEntry);
    }
};

export const logError = (message, error) => {
    log('ERROR', message, { error: error.message, stack: error.stack });
};

export const logInfo = (message, data) => {
    log('INFO', message, data);
};
