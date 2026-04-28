import { errorResponse } from '../utils/response.handler.js';

export const authorizeRole = (...allowedRoles) => {
    return (req, res, next) => {
        try {
            if (!req.user) {
                return errorResponse(res, 401, 'Unauthorized: User not authenticated');
            }

            if (!allowedRoles.includes(req.user.role)) {
                return errorResponse(res, 403, `Forbidden: Only ${allowedRoles.join(', ')} can access this resource`);
            }

            next();
        } catch (error) {
            return errorResponse(res, 500, 'Authorization error', error.message);
        }
    };
};
