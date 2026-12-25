import AdminApp from "./AdminApp";
import { createAdminClient } from "./adminClient";

const client = createAdminClient();

export default function Admin() {
  return <AdminApp client={client} name="Mandate Resurrection" />;
}
