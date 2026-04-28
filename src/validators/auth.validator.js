import Joi from 'joi';

const authValidators = {
    register: Joi.object({
        name: Joi.string().min(3).max(100).required(),
        email: Joi.string().email().required(),
        phone: Joi.string().allow('', null).optional(),
        password: Joi.string().min(6).required(),
        role: Joi.string().valid('user', 'principal', 'teacher').optional()
    }),

    login: Joi.object({
        email: Joi.string().email().required(),
        password: Joi.string().required()
    })
};

export default authValidators;
