import React from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { SITE_NAME, siteContacts } from "@/lib/site";

const Contact = () => {
  return (
    <div className="min-h-screen bg-background text-slate-800">
      <Header />
      <main className="max-w-4xl mx-auto px-4 py-12">
        <h1 className="text-3xl font-bold mb-6 text-blue-800">Contact Us</h1>
        <p className="mb-6">
          We'd love to hear from you. Whether you have a question about legal resources, want to
          report an issue, or simply want to reach out—our team is here to help.
        </p>
        {siteContacts.email || siteContacts.phone || siteContacts.address ? (
          <div className="space-y-4">
            {siteContacts.email && (
              <div>
                <h2 className="text-xl font-semibold">Email</h2>
                <p><a href={`mailto:${siteContacts.email}`} className="text-primary hover:underline">{siteContacts.email}</a></p>
              </div>
            )}
            {siteContacts.phone && (
              <div>
                <h2 className="text-xl font-semibold">Phone</h2>
                <p><a href={`tel:${siteContacts.phone.replace(/\s+/g, '')}`} className="text-primary hover:underline">{siteContacts.phone}</a></p>
              </div>
            )}
            {siteContacts.address && (
              <div>
                <h2 className="text-xl font-semibold">Address</h2>
                <p>{siteContacts.address.map((line, i) => <React.Fragment key={i}>{i > 0 && <br />}{line}</React.Fragment>)}</p>
              </div>
            )}
          </div>
        ) : (
          <p className="text-muted-foreground">
            The {SITE_NAME}'s official contact details are being confirmed and will be published here.
          </p>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default Contact;
