"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.StorageModule = void 0;
const data_source_1 = require("./data-source");
const common_1 = require("@nestjs/common");
const postgres_storage_1 = require("./postgres.storage");
const storage_tokens_1 = require("./storage.tokens");
let StorageModule = class StorageModule {
};
exports.StorageModule = StorageModule;
exports.StorageModule = StorageModule = __decorate([
    (0, common_1.Module)({
        providers: [
            {
                provide: storage_tokens_1.FIXFLOW_STORE,
                useFactory: async () => {
                    const source = await (0, data_source_1.makeDataSource)().initialize();
                    try {
                        await source.runMigrations();
                        return new postgres_storage_1.PostgresStorage(source.manager);
                    }
                    catch (error) {
                        await source.destroy();
                        throw error;
                    }
                },
            },
        ],
        exports: [storage_tokens_1.FIXFLOW_STORE],
    })
], StorageModule);
//# sourceMappingURL=storage.module.js.map