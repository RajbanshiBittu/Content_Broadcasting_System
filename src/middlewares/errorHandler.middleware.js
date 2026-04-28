import { errorResponse } from '../utils/response.handler.js';

export const errorHandlerMiddleware = (err, req, res, next) => {
    console.error('Error:', err.message);
    
    // Default error
    let statusCode = err.statusCode || 500;
    let message = err.message || 'Internal Server Error';
    
    // Handle specific error types
    if (err.name === 'ValidationError') {
        statusCode = 400;
        message = 'Validation Error';
    }
    
    if (err.name === 'UnauthorizedError') {
        statusCode = 401;
        message = 'Unauthorized';
    }
    
    if (err.name === 'ForbiddenError') {
        statusCode = 403;
        message = 'Forbidden';
    }
    
    return errorResponse(res, statusCode, message, err.message);
};
