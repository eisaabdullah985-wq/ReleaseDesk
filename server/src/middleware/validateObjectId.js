import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';

export function validateObjectId(paramName = 'id') {
  return (req, _res, next) => {
    const value = req.params[paramName];
    if (!mongoose.Types.ObjectId.isValid(value)) {
      return next(new AppError(`Invalid ${paramName} format.`, 400));
    }
    return next();
  };
}
