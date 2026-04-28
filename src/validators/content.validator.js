import Joi from 'joi';

const contentValidators = {
    upload: Joi.object({
        title: Joi.string().min(3).max(255).required(),
        description: Joi.string().allow('', null),
        subject: Joi.string().required(),
        // These are required to build the schedule entry
        duration: Joi.number().integer().min(1).default(5),
        start_time: Joi.date().iso().required(),
        end_time: Joi.date().iso().greater(Joi.ref('start_time')).required()
    })
};

export default contentValidators;