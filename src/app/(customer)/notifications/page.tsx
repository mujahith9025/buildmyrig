import { NotificationsCenterClient } from "@/components/customer/notifications-center-client";
import { requirePageAccess } from "@/lib/auth/page-guards";
import { listCustomerNotifications } from "@/services/notification.service";

export const dynamic = "force-dynamic";

export default async function CustomerNotificationsPage() {
  const context = await requirePageAccess(["CUSTOMER"], { loginPath: "/login" });
  const initialData = await listCustomerNotifications(context, { limit: 40 });

  return <NotificationsCenterClient initialData={initialData} />;
}
