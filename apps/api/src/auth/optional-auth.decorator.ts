import { SetMetadata } from '@nestjs/common';

export const IS_OPTIONAL_AUTH_KEY = 'isOptionalAuth';

// The route works for signed-in and anonymous callers. A valid session attaches the user to the
// request (see CurrentUser); without one the request continues instead of failing with 401.
export const OptionalAuth = () => SetMetadata(IS_OPTIONAL_AUTH_KEY, true);
