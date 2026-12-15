import { handleApiRequest } from '../../server/apiRouter.ts';

export default async (req: Request) => {
  return handleApiRequest(req);
};

export const config = {
  path: '/api/*',
};
