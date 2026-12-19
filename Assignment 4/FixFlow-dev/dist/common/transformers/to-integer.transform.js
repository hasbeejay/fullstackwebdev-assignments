"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toInteger = void 0;
const toInteger = ({ value }) => {
    if (typeof value === 'number')
        return value;
    if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) {
        return Number(value.trim());
    }
    return typeof value === 'string' ? Number.NaN : value;
};
exports.toInteger = toInteger;
//# sourceMappingURL=to-integer.transform.js.map