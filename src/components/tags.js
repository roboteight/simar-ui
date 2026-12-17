// <simar-*> tags. Expands each tag into the native markup the other parts enhance (see ../tags.js).
import { register } from '../core.js';
import { expandTags } from '../tags.js';

register('tags', (claim, scope) => expandTags(scope));
