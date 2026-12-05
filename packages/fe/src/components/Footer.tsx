import { Link } from "react-router-dom";
import packageJson from "../../package.json";
import { CONTACT_EMAIL } from "../features/contacts/contactEmail";

export default function Footer() {
  return (
    <footer className="text-xs p-3">
      {/* on mobile the name sits on its own line above the links */}
      <span className="block sm:inline">
        donkey horse {packageJson.version}
      </span>
      <span className="hidden sm:inline"> - </span>
      <Link to="/archive">archive</Link>
      {" - "}
      <Link to="/go-foss">go-foss</Link>
      {" - "}
      <a href="https://github.com/skkskine/donkey-horse" target="_blank">
        github
      </a>
      {CONTACT_EMAIL && (
        <>
          {" - "}
          <Link to="/contacts">contacts</Link>
        </>
      )}
    </footer>
  );
}
