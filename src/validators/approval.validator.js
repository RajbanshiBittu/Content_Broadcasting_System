import Joi from 'joi';

const approvalValidators = {
    /**
     * Strict Requirement: rejection_reason MUST be included when status is 'rejected'
     * Minimum length: 5 characters
     */
    review: Joi.object({
        status: Joi.string().valid('approved', 'rejected').required(),
        rejection_reason: Joi.when('status', {
            is: 'rejected',
            then: Joi.string().min(5).required(),
            otherwise: Joi.string().allow('', null).optional()
        })
    })
};

export default approvalValidators;