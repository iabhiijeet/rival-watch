import express from 'express';
import request from 'supertest';
import { describe, it } from 'vitest';
import { z } from 'zod';

import { validatedController } from './validated-controller.js';

describe('validatedController', () => {
  it('uses the parsed value without re-parsing transformed query inputs', async () => {
    const app = express();
    app.get(
      '/flag',
      ...validatedController(
        z.object({ query: z.object({ flag: z.stringbool() }) }),
        ({ query }, _req, res) => {
          res.json(query);
        },
      ),
    );

    await request(app).get('/flag?flag=true').expect(200, { flag: true });
  });
});
