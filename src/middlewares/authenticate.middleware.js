import jwt from 'jsonwebtoken';

export const authMiddleware = (req,res,next) => {
    try {
        const authHeader = req.headers.authorization;

        if(!authHeader){
            return res.status(401).json({ success: false, message: "Unauthorized: No token provided" });
        }

        // Remove 'Bearer ' prefix if present
        const token = authHeader.startsWith('Bearer ') 
            ? authHeader.substring(7) 
            : authHeader;

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        req.user = decoded;

        next();
    } catch (error) {
        return res.status(401).json({ success: false, message: "Unauthorized: Invalid token", error: error.message });
    }

};