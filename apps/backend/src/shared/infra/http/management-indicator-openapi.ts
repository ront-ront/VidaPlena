import { errorResponse } from './contracts/m0'
import {
  indicatorsQuery,
  indicatorsResponse,
} from './contracts/management-indicators'
export const managementIndicatorOpenApiPaths = {
  '/management/indicators': {
    get: {
      operationId: 'readManagementIndicators',
      tags: ['Gestao'],
      security: [{ bearerAuth: [] }],
      requestParams: { query: indicatorsQuery },
      responses: {
        '200': {
          description:
            'Indicadores agregados com supressão de grupos pequenos; fórmulas provisórias de desenvolvimento.',
          content: { 'application/json': { schema: indicatorsResponse } },
        },
        ...Object.fromEntries(
          ['400', '401', '403', '503'].map((status) => [
            status,
            {
              description: 'Consulta não autorizada ou indisponível',
              content: { 'application/json': { schema: errorResponse } },
            },
          ]),
        ),
      },
    },
  },
}
