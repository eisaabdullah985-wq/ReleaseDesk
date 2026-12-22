import { RELEASE_STATUS } from '../constants/releaseStatus.js';
import { Release } from '../models/Release.js';
import { Service } from '../models/Service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { parseBody, serviceSchema } from '../utils/validators.js';

function summarizeService(service, releases = []) {
  const stagingRelease = releases.find((r) => r.status === RELEASE_STATUS.IN_STAGING) || null;
  const productionRelease = releases.find((r) => r.status === RELEASE_STATUS.IN_PRODUCTION) || null;

  return {
    ...service.toJSON(),
    stagingRelease: stagingRelease
      ? {
          id: stagingRelease.id,
          version: stagingRelease.version,
          gitBranch: stagingRelease.gitBranch || '',
          commitHash: stagingRelease.commitHash || '',
          pushedToGit: Boolean(stagingRelease.pushedToGit),
          updatedAt: stagingRelease.updatedAt,
        }
      : null,
    productionRelease: productionRelease
      ? {
          id: productionRelease.id,
          version: productionRelease.version,
          gitBranch: productionRelease.gitBranch || '',
          commitHash: productionRelease.commitHash || '',
          pushedToGit: Boolean(productionRelease.pushedToGit),
          updatedAt: productionRelease.updatedAt,
        }
      : null,
    releaseCount: releases.length,
  };
}

export const listServices = asyncHandler(async (req, res) => {
  const services = await Service.find({ ownerId: req.user._id }).sort({ createdAt: -1 });
  const serviceIds = services.map((s) => s._id);

  const releases = await Release.find({
    ownerId: req.user._id,
    serviceId: { $in: serviceIds },
  })
    .select('serviceId version status gitBranch commitHash pushedToGit updatedAt')
    .sort({ createdAt: -1 });

  const releasesByService = new Map();
  for (const release of releases) {
    const key = release.serviceId.toString();
    if (!releasesByService.has(key)) releasesByService.set(key, []);
    releasesByService.get(key).push(release);
  }

  const data = services.map((service) =>
    summarizeService(service, releasesByService.get(service._id.toString()) || [])
  );

  return res.status(200).json({ services: data });
});

export const getService = asyncHandler(async (req, res) => {
  const service = await Service.findOne({ _id: req.params.id, ownerId: req.user._id });
  if (!service) {
    throw new AppError('Service not found.', 404);
  }

  const releases = await Release.find({ serviceId: service._id, ownerId: req.user._id })
    .select('serviceId version status gitBranch commitHash pushedToGit updatedAt')
    .sort({ createdAt: -1 });

  return res.status(200).json({ service: summarizeService(service, releases) });
});

export const createService = asyncHandler(async (req, res) => {
  const payload = parseBody(serviceSchema, req.body);

  const service = await Service.create({
    ...payload,
    ownerId: req.user._id,
  });

  return res.status(201).json({ service: summarizeService(service, []) });
});

export const updateService = asyncHandler(async (req, res) => {
  const payload = parseBody(serviceSchema, req.body);

  const service = await Service.findOneAndUpdate(
    { _id: req.params.id, ownerId: req.user._id },
    payload,
    { new: true, runValidators: true }
  );

  if (!service) {
    throw new AppError('Service not found.', 404);
  }

  const releases = await Release.find({ serviceId: service._id, ownerId: req.user._id })
    .select('serviceId version status updatedAt');

  return res.status(200).json({ service: summarizeService(service, releases) });
});

export const deleteService = asyncHandler(async (req, res) => {
  const service = await Service.findOneAndDelete({
    _id: req.params.id,
    ownerId: req.user._id,
  });

  if (!service) {
    throw new AppError('Service not found.', 404);
  }

  // Cascade delete releases so no orphan records stay in MongoDB
  await Release.deleteMany({ serviceId: service._id, ownerId: req.user._id });

  return res.status(200).json({ message: 'Service and its releases deleted.' });
});
