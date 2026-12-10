/**
 * utils/asyncHandler.js
 *
 * Wraps async Express route handlers to catch rejected promises.
 *
 * WHY: Without this, if an async controller throws an error, Express
 * won't catch it and your server will hang (no response) or crash.
 *
 * BEFORE (ugly, repetitive):
 *   router.get('/listings', async (req, res, next) => {
 *     try {
 *       const data = await ListingService.getAll();
 *       res.json(data);
 *     } catch (err) {
 *       next(err); // must manually pass to error handler
 *     }
 *   });
 *
 * AFTER (clean):
 *   router.get('/listings', asyncHandler(async (req, res) => {
 *     const data = await ListingService.getAll();
 *     res.json(data);
 *   }));
 *
 * asyncHandler passes any thrown error to Express's next() for us.
 */

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

