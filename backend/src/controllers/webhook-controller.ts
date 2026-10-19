import { z } from 'zod';

import type { WebhookService } from '../services/webhook-service.js';
import { webhookQuerySchema } from '../shared/index.js';
import { validatedController } from './validated-controller.js';

export function createWebhookController(service: Pick<WebhookService, 'accept'>) {
  return validatedController(
    z.object({ body: z.instanceof(Buffer), query: webhookQuerySchema }),
    async ({ body, query }, req, res) => {
      const signature = req.get('x-context-signature');
      const eventId = req.get('x-context-id');
      const eventType = req.get('x-context-event');
      const result = await service.accept(
        body,
        {
          ...(signature ? { signature } : {}),
          ...(eventId ? { eventId } : {}),
          ...(eventType ? { eventType } : {}),
        },
        query.pageId,
      );
      res.status(202).json({ data: result });
    },
  );
}
