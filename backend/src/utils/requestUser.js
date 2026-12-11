export const getRequestUserId = (req) => req.user?.id || req.user?.userId || null;
