import { CONTACT_EMAIL } from "./contactEmail";

export default function Contacts() {
  if (!CONTACT_EMAIL) {
    return <div className="text-sm">no contact email configured</div>;
  }

  return (
    <div className="text-sm">
      any inquiries to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
    </div>
  );
}
