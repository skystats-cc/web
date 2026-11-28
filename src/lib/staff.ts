import { useEffect, useState } from 'react';
import { api } from './api';
import { useSession } from './session';

/** Whether to show the staff panel. The server still checks the Discord role on every staff call. */
export function useIsStaff() {
  const { account } = useSession();
  const [staff, setStaff] = useState(false);
  useEffect(() => {
    if (!account) return setStaff(false);
    api.staff
      .me()
      .then((r) => setStaff(r?.staff === true))
      .catch(() => setStaff(false));
  }, [account?.uuid]); // eslint-disable-line react-hooks/exhaustive-deps
  return staff;
}
