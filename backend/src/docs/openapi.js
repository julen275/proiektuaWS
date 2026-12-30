// 6. milestonea: REST API osoaren OpenAPI 3.0.3 espezifikazioa (/api-docs eta /api-docs.json).
// Nabigatzailean saioa hasita dagoenean, Swagger UI-k saio-cookie bera erabiltzen du eskaerak probatzeko.

const arrakastaEskema = (dataEskema) => ({
  type: 'object',
  properties: {
    success: { type: 'boolean', example: true },
    data: dataEskema,
    message: { type: 'string', example: 'Eragiketa ondo egin da' }
  }
});

const erroreErantzuna = (deskribapena, kodea, mezua) => ({
  description: deskribapena,
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/Errorea' },
      example: { success: false, error: { code: kodea, message: mezua } }
    }
  }
});

const openapiDokumentua = {
  openapi: '3.0.3',
  info: {
    title: 'bildumakWS REST API',
    version: '1.0.0',
    description:
      'Web Sistemak (2026-27) — Filmen katalogoa, erabiltzaileen bildumak, administrazioa eta komunitatearen estatistikak.'
  },
  servers: [{ url: '/', description: 'Zerbitzari lokala / Docker' }],
  tags: [
    { name: 'Osasuna', description: 'Zerbitzariaren eta datu-basearen egoera' },
    { name: 'Saioa', description: 'Uneko erabiltzailearen saioa' },
    { name: 'Katalogoa', description: 'Filmen bilaketa eta kudeaketa (irudien igoera barne)' },
    { name: 'Komunitatea', description: 'Iruzkin publikoak eta estatistika orokorrak (6. milestonea)' },
    { name: 'Bilduma', description: 'Erabiltzaile bakoitzaren bilduma pertsonala' },
    { name: 'Administrazioa', description: 'Erabiltzaileen kudeaketa (admin soilik)' }
  ],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'connect.sid',
        description: 'Express-session saio-cookiea (/login bidez lortua)'
      }
    },
    schemas: {
      Item: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '67f12a34b56c78d901e23f45' },
          apiId: { type: 'string', example: '603' },
          izena: { type: 'string', example: 'Matrix' },
          irudia: { type: 'string', nullable: true, example: '/images/tmdb-603.jpg' },
          generoak: { type: 'array', items: { type: 'string' }, example: ['Ciencia ficción', 'Acción'] },
          data: { type: 'string', example: '1999-03-31' },
          puntuazioa: { type: 'number', nullable: true, minimum: 0, maximum: 10, example: 8.2 },
          sinopsia: { type: 'string', example: 'Neo hacker gazteak errealitatearen egia ezagutzen du.' }
        }
      },
      ItemIdazketaMultipart: {
        type: 'object',
        properties: {
          izena: { type: 'string', maxLength: 200, example: 'Film berria' },
          generoak: { type: 'string', description: 'Komaz bereizita', example: 'Drama, Comedia' },
          data: { type: 'string', example: '2026-12-30' },
          puntuazioa: { type: 'number', minimum: 0, maximum: 10, example: 7.8 },
          sinopsia: { type: 'string', maxLength: 2000, example: 'Filmaren laburpena.' },
          irudia: { type: 'string', format: 'binary', description: 'JPG, PNG edo WEBP (gehienez 2 MB)' },
          irudiaKendu: { type: 'boolean', description: 'Aurreko irudia ezabatzeko (PUT/PATCH)' }
        }
      },
      UserItem: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '67f12a34b56c78d901e23f99' },
          user: { type: 'string', example: '67f12a34b56c78d901e23f01' },
          item: { $ref: '#/components/schemas/Item' },
          rating: { type: 'integer', minimum: 1, maximum: 5, nullable: true, example: 5 },
          comment: { type: 'string', maxLength: 500, example: 'Maisulana!' },
          dateSaved: { type: 'string', format: 'date-time' }
        }
      },
      User: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '67f12a34b56c78d901e23f01' },
          name: { type: 'string', example: 'Ane' },
          lastName: { type: 'string', example: 'Adibidea' },
          email: { type: 'string', format: 'email', example: 'ane@adibidea.eus' },
          role: { type: 'string', enum: ['user', 'admin'], example: 'user' }
        }
      },
      Errorea: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'VALIDATION_ERROR' },
              message: { type: 'string', example: 'Datu baliogabeak' },
              details: { type: 'array', items: { type: 'object' } }
            }
          }
        }
      }
    },
    responses: {
      SaioGabe: erroreErantzuna('Saioa hasi gabe', 'UNAUTHORIZED', 'Saioa hasi behar duzu'),
      Debekatua: erroreErantzuna('Baimenik gabe (admin soilik)', 'FORBIDDEN', 'Administratzaileentzat bakarrik'),
      EzAurkitua: erroreErantzuna('Ez da baliabidea aurkitu', 'NOT_FOUND', 'Ez da baliabidea aurkitu'),
      Baliogabea: erroreErantzuna('Balidazio-errorea', 'VALIDATION_ERROR', 'Datu baliogabeak'),
      MugaGainditua: erroreErantzuna('Eskaera gehiegi (rate limit)', 'TOO_MANY_REQUESTS', 'Eskaera gehiegi denbora gutxian.')
    }
  },
  security: [{ cookieAuth: [] }],
  paths: {
    '/api/health': {
      get: {
        tags: ['Osasuna'],
        summary: 'Zerbitzariaren eta MongoDBren egoera egiaztatu',
        security: [],
        responses: {
          200: {
            description: 'Zerbitzaria eta datu-basea prest',
            content: {
              'application/json': {
                schema: arrakastaEskema({
                  type: 'object',
                  properties: {
                    egoera: { type: 'string', example: 'ok' },
                    datuBasea: { type: 'string', example: 'konektatuta' },
                    iraupenaSeg: { type: 'integer', example: 124 }
                  }
                })
              }
            }
          },
          503: erroreErantzuna('Datu-basea deskonektatuta', 'SERVICE_UNAVAILABLE', 'Datu-basea ez dago erabilgarri')
        }
      }
    },
    '/api/ni': {
      get: {
        tags: ['Saioa'],
        summary: 'Saioa hasita duen erabiltzailearen izena eta rola',
        responses: {
          200: {
            description: 'Uneko erabiltzailea',
            content: {
              'application/json': {
                schema: arrakastaEskema({
                  type: 'object',
                  properties: {
                    name: { type: 'string', example: 'Ane' },
                    role: { type: 'string', enum: ['user', 'admin'] }
                  }
                })
              }
            }
          },
          401: { $ref: '#/components/responses/SaioGabe' }
        }
      }
    },
    '/api/estatistikak': {
      get: {
        tags: ['Komunitatea'],
        summary: 'Plataformaren estatistika orokorrak eta Top 5 rankingak',
        responses: {
          200: {
            description: 'MongoDB Aggregation Pipeline bidez kalkulatutako estatistikak',
            content: { 'application/json': { schema: arrakastaEskema({ type: 'object' }) } }
          },
          401: { $ref: '#/components/responses/SaioGabe' }
        }
      }
    },
    '/api/items': {
      get: {
        tags: ['Katalogoa'],
        summary: 'Katalogoko filmak bilatu, iragazi, ordenatu eta orrikatu',
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Bilaketa-testua' },
          { name: 'eremua', in: 'query', schema: { type: 'string', enum: ['izena', 'generoa', 'id'] } },
          { name: 'generoa', in: 'query', schema: { type: 'string' } },
          { name: 'minPuntuazioa', in: 'query', schema: { type: 'number', minimum: 0, maximum: 10 } },
          { name: 'ordena', in: 'query', schema: { type: 'string', enum: ['izena', 'data', 'puntuazioa'] } },
          { name: 'dir', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 500 } },
          { name: 'orria', in: 'query', schema: { type: 'integer', minimum: 1 } }
        ],
        responses: {
          200: {
            description: 'Filmen zerrenda',
            content: {
              'application/json': {
                schema: arrakastaEskema({ type: 'array', items: { $ref: '#/components/schemas/Item' } })
              }
            }
          },
          400: { $ref: '#/components/responses/Baliogabea' },
          401: { $ref: '#/components/responses/SaioGabe' }
        }
      },
      post: {
        tags: ['Katalogoa'],
        summary: 'Katalogoan elementu berri bat sortu (admin soilik)',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: { $ref: '#/components/schemas/ItemIdazketaMultipart', required: ['izena'] }
            },
            'application/json': {
              schema: { $ref: '#/components/schemas/ItemIdazketaMultipart', required: ['izena'] }
            }
          }
        },
        responses: {
          201: {
            description: 'Elementua sortuta (apiId: admin-<ObjectId>)',
            content: { 'application/json': { schema: arrakastaEskema({ $ref: '#/components/schemas/Item' }) } }
          },
          400: { $ref: '#/components/responses/Baliogabea' },
          401: { $ref: '#/components/responses/SaioGabe' },
          403: { $ref: '#/components/responses/Debekatua' }
        }
      }
    },
    '/api/items/{id}': {
      parameters: [
        { name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'MongoDB _id edo apiId' }
      ],
      get: {
        tags: ['Katalogoa'],
        summary: 'Elementu baten xehetasunak lortu',
        responses: {
          200: {
            description: 'Elementua aurkituta',
            content: { 'application/json': { schema: arrakastaEskema({ $ref: '#/components/schemas/Item' }) } }
          },
          404: { $ref: '#/components/responses/EzAurkitua' }
        }
      },
      put: {
        tags: ['Katalogoa'],
        summary: 'Elementua osorik ordezkatu (admin soilik)',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: { $ref: '#/components/schemas/ItemIdazketaMultipart', required: ['izena'] }
            },
            'application/json': {
              schema: { $ref: '#/components/schemas/ItemIdazketaMultipart', required: ['izena'] }
            }
          }
        },
        responses: {
          200: { description: 'Elementua ordezkatuta' },
          400: { $ref: '#/components/responses/Baliogabea' },
          403: { $ref: '#/components/responses/Debekatua' },
          404: { $ref: '#/components/responses/EzAurkitua' }
        }
      },
      patch: {
        tags: ['Katalogoa'],
        summary: 'Elementuaren eremu batzuk eguneratu (admin soilik)',
        requestBody: {
          content: {
            'multipart/form-data': { schema: { $ref: '#/components/schemas/ItemIdazketaMultipart' } },
            'application/json': { schema: { $ref: '#/components/schemas/ItemIdazketaMultipart' } }
          }
        },
        responses: {
          200: { description: 'Elementua eguneratuta' },
          400: { $ref: '#/components/responses/Baliogabea' },
          403: { $ref: '#/components/responses/Debekatua' },
          404: { $ref: '#/components/responses/EzAurkitua' }
        }
      },
      delete: {
        tags: ['Katalogoa'],
        summary: 'Kaskadako ezabaketa: elementua, UserItem-ak eta irudia (admin soilik)',
        responses: {
          200: { description: 'Elementua eta lotutako datuak ezabatuta' },
          403: { $ref: '#/components/responses/Debekatua' },
          404: { $ref: '#/components/responses/EzAurkitua' }
        }
      }
    },
    '/api/items/{id}/iruzkinak': {
      get: {
        tags: ['Komunitatea'],
        summary: 'Film bati buruzko komunitatearen balorazioak eta iruzkinak',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'MongoDB _id edo apiId' }
        ],
        responses: {
          200: {
            description: 'Batez besteko balorazioa, gordetze-kopurua eta azken iruzkinak',
            content: { 'application/json': { schema: arrakastaEskema({ type: 'object' }) } }
          },
          404: { $ref: '#/components/responses/EzAurkitua' }
        }
      }
    },
    '/api/bilduma': {
      get: {
        tags: ['Bilduma'],
        summary: 'Uneko erabiltzailearen bilduma eskuratu',
        parameters: [
          { name: 'minRating', in: 'query', schema: { type: 'integer', minimum: 0, maximum: 5 } },
          { name: 'genre', in: 'query', schema: { type: 'string' } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['izena', 'balorazioa', 'data'] } },
          { name: 'dir', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } }
        ],
        responses: {
          200: {
            description: 'Erabiltzailearen bildumako elementuak',
            content: {
              'application/json': {
                schema: arrakastaEskema({ type: 'array', items: { $ref: '#/components/schemas/UserItem' } })
              }
            }
          }
        }
      },
      post: {
        tags: ['Bilduma'],
        summary: 'Elementu bat bilduma pertsonalean gorde',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['itemId'],
                properties: {
                  itemId: { type: 'string', description: 'Item dokumentuaren MongoDB _id-a' },
                  rating: { type: 'integer', minimum: 1, maximum: 5 },
                  comment: { type: 'string', maxLength: 500 }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Bilduman gordeta' },
          404: { $ref: '#/components/responses/EzAurkitua' },
          409: erroreErantzuna('Elementua lehendik bilduman dago', 'CONFLICT', 'Lehendik existitzen da')
        }
      },
      delete: {
        tags: ['Bilduma'],
        summary: 'Uneko erabiltzailearen bilduma osoa hustu',
        responses: { 200: { description: 'Bilduma hustuta' } }
      }
    },
    '/api/bilduma/partekatu': {
      post: {
        tags: ['Bilduma'],
        summary: 'Bilduma publikoki partekatzeko ausazko esteka sortu edo berritu (6. milestonea)',
        responses: {
          200: {
            description: 'Esteka sortuta (/bilduma/:token saiorik gabe irakurtzeko soilik)',
            content: {
              'application/json': {
                schema: arrakastaEskema({
                  type: 'object',
                  properties: {
                    shareToken: { type: 'string', example: '9f4b2c1a0e8d7f6a5b4c3d2e1f0a9b8c' },
                    url: { type: 'string', example: '/bilduma/9f4b2c1a0e8d7f6a5b4c3d2e1f0a9b8c' }
                  }
                })
              }
            }
          }
        }
      },
      delete: {
        tags: ['Bilduma'],
        summary: 'Bilduma partekatzeko esteka desaktibatu',
        responses: { 200: { description: 'Esteka desaktibatuta' } }
      }
    },
    '/api/bilduma/{id}': {
      parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
      patch: {
        tags: ['Bilduma'],
        summary: 'Bildumako sarrera baten balorazioa edo iruzkina eguneratu',
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  rating: { type: 'integer', minimum: 1, maximum: 5 },
                  comment: { type: 'string', maxLength: 500 }
                }
              }
            }
          }
        },
        responses: { 200: { description: 'Eguneratuta' }, 404: { $ref: '#/components/responses/EzAurkitua' } }
      },
      delete: {
        tags: ['Bilduma'],
        summary: 'Elementu bat bildumatik kendu',
        responses: { 200: { description: 'Elementua kenduta' }, 404: { $ref: '#/components/responses/EzAurkitua' } }
      }
    },
    '/api/users': {
      get: {
        tags: ['Administrazioa'],
        summary: 'Erabiltzaileen zerrenda bilaketa eta rol-iragazkiarekin (admin soilik)',
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'role', in: 'query', schema: { type: 'string', enum: ['user', 'admin'] } }
        ],
        responses: {
          200: {
            description: 'Erabiltzaileen zerrenda',
            content: {
              'application/json': {
                schema: arrakastaEskema({ type: 'array', items: { $ref: '#/components/schemas/User' } })
              }
            }
          },
          403: { $ref: '#/components/responses/Debekatua' }
        }
      },
      post: {
        tags: ['Administrazioa'],
        summary: 'Erabiltzaile berria sortu (admin soilik)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'lastName', 'email', 'password'],
                properties: {
                  name: { type: 'string' },
                  lastName: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 8, maxLength: 72 },
                  role: { type: 'string', enum: ['user', 'admin'] }
                }
              }
            }
          }
        },
        responses: { 201: { description: 'Erabiltzailea sortuta' }, 403: { $ref: '#/components/responses/Debekatua' } }
      }
    },
    '/api/users/{id}': {
      parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
      get: {
        tags: ['Administrazioa'],
        summary: 'Erabiltzaile baten datuak eta bere bilduma ikusi (admin soilik)',
        responses: { 200: { description: 'Erabiltzailea eta bere bilduma' }, 404: { $ref: '#/components/responses/EzAurkitua' } }
      },
      put: {
        tags: ['Administrazioa'],
        summary: 'Erabiltzaile baten datuak eta rola editatu (admin soilik)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'lastName', 'email', 'role'],
                properties: {
                  name: { type: 'string' },
                  lastName: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  role: { type: 'string', enum: ['user', 'admin'] },
                  password: { type: 'string', description: 'Hutsik utziz gero ez da aldatzen' }
                }
              }
            }
          }
        },
        responses: { 200: { description: 'Erabiltzailea eguneratuta' } }
      },
      delete: {
        tags: ['Administrazioa'],
        summary: 'Erabiltzailea eta bere UserItem guztiak ezabatu (admin soilik)',
        responses: { 200: { description: 'Erabiltzailea eta bere bilduma ezabatuta' } }
      }
    }
  }
};

export default openapiDokumentua;
