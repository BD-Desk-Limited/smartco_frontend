import PhoneHint from '@/components/account/common/PhoneHint';
import { PHONE_PLACEHOLDER } from '@/utilities/verifyInput';
import React, { useEffect, useMemo, useState } from 'react';
import { FaEdit } from 'react-icons/fa';
import { useAuth } from '@/contexts/authContext';
import {
  getCompanyDetails,
  updateCompanyDetailsService,
  startCompanyContactChangeService,
  confirmCompanyContactChangeService,
} from '@/services/companyServices';
import ContactCodes from './ContactCodes';
import CompanyLogo from './CompanyLogo';
import CompanyBrands from './CompanyBrands';
import {
  verifyEmail,
  verifyInputText,
  verifyPhoneNumber,
} from '@/utilities/verifyInput';
import Button from '@/components/account/common/Button';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import WarningModal from '@/components/account/common/WarningModal';
import SuccessModal from '@/components/account/common/SuccessModal';
import { useConfirm } from '@/components/account/common/ConfirmModal';

/*
  The company's details (My Profile > Company Information). Every admin can see them; only the
  super admin can change them (PATCH /companies). The currency is shown but cannot be changed:
  every price and sale already recorded is in it.
  Prices and tax: whether product prices include tax (company.pricesIncludeTax, on by default). On,
  a price is what the customer pays and the tax comes out of it; off, the till adds the tax on top.
  Switching changes what every product's price means, so it asks first.
  The email and phone number change only with codes: one sent to the CURRENT business email
  (someone who only got into the super admin's session cannot take the business over), and one
  to the new email / phone. See ContactCodes.
*/
const CONTACT_FIELDS = ['email', 'phoneNumber'];
const EDITABLE_FIELDS = [
  'name',
  'email',
  'phoneNumber',
  'address',
  'businessType',
  'numberOfEmployees',
];
const EMPLOYEE_RANGES = ['1-50', '51-200', '201-500', '501-2000', '2001+'];

const toFormState = (company) =>
  Object.fromEntries(EDITABLE_FIELDS.map((f) => [f, company?.[f] || '']));

const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
};

const InfoRow = ({ label, value }) => (
  <div className="flex flex-col gap-1">
    <span className="text-xs text-text-gray">{label}</span>
    <span className="text-sm text-text-black font-semibold break-words">
      {value || '—'}
    </span>
  </div>
);

const inputClass =
  'mt-1 border border-gray-border rounded-md p-2 w-full focus:outline-none text-sm text-text-gray focus:ring-2 focus:ring-brand-blue';

const FormField = ({
  id,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  hint,
}) => (
  <label htmlFor={id} className="text-sm font-semibold text-text-gray">
    {label}
    <input
      id={id}
      type={type}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(id, e.target.value)}
      className={inputClass}
    />
    {hint}
  </label>
);

const CompanyInformation = () => {
  const { user, setUser } = useAuth();
  const canEdit = user?.superAdmin === true;

  const [company, setCompany] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState(() => toFormState(null));
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [success, setSuccess] = useState(null); // the message to show
  const [pricingBusy, setPricingBusy] = useState(false);
  const [confirm, confirmModal] = useConfirm();
  // the email / phone change waiting for its codes: { sentTo, contact }
  const [verification, setVerification] = useState(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const response = await getCompanyDetails();
      if (!live) return;
      if (response.error) {
        setLoadError(response.error);
        return;
      }
      setLoadError(null);
      setCompany(response.data);
    })();
    return () => {
      live = false;
    };
  }, [attempt]);

  // only the fields that differ from what is saved
  const changes = useMemo(() => {
    const changed = {};
    EDITABLE_FIELDS.forEach((field) => {
      const value = (form[field] || '').trim();
      if (value !== (company?.[field] || '')) changed[field] = value;
    });
    return changed;
  }, [form, company]);

  const startEditing = () => {
    setForm(toFormState(company));
    setError(null);
    setIsEditing(true);
  };

  const handleFieldChange = (field, value) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const validate = () => {
    const nameCheck = verifyInputText(form.name);
    if (!nameCheck.passed || form.name.trim().length < 2) {
      return 'Please enter the business name.';
    }
    const emailCheck = verifyEmail(form.email.trim());
    if (!emailCheck.passed) return emailCheck.message;
    const phoneCheck = verifyPhoneNumber(form.phoneNumber.trim());
    if (!phoneCheck.passed) {
      return `${phoneCheck.message}`;
    }
    return null;
  };

  const handleOpenConfirm = () => {
    setError(null);
    if (Object.keys(changes).length === 0) {
      setError('You have not made any changes.');
      return;
    }
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setConfirming(true);
  };

  const applySaved = (saved) => {
    setCompany(saved);
    // the company name shows in the header and elsewhere from the signed-in user
    if (saved?.name) setUser((prev) => ({ ...prev, companyName: saved.name }));
  };

  const contactChanges = Object.fromEntries(
    Object.entries(changes).filter(([field]) => CONTACT_FIELDS.includes(field))
  );
  const otherChanges = Object.fromEntries(
    Object.entries(changes).filter(([field]) => !CONTACT_FIELDS.includes(field))
  );
  const changesContact = Object.keys(contactChanges).length > 0;

  const sendCodes = (contact) => startCompanyContactChangeService(contact);

  // other details save at once; the email / phone wait for their codes
  const handleSave = async () => {
    setSaving(true);
    setError(null);
    const savedOthers = Object.keys(otherChanges).length > 0;
    if (savedOthers) {
      const response = await updateCompanyDetailsService(otherChanges);
      if (response.error) {
        setSaving(false);
        setConfirming(false);
        setError(response.error);
        return;
      }
      applySaved(response.data);
    }
    if (changesContact) {
      const response = await sendCodes(contactChanges);
      setSaving(false);
      setConfirming(false);
      if (response.error) {
        setError(
          savedOthers
            ? `The other details were saved, but the email / phone change could not start: ${response.error}`
            : response.error
        );
        return;
      }
      setVerification({
        sentTo: response.data.sentTo,
        contact: contactChanges,
      });
      return;
    }
    setSaving(false);
    setConfirming(false);
    setIsEditing(false);
    setSuccess('The company details were updated.');
  };

  const handleVerified = (saved) => {
    applySaved(saved);
    setVerification(null);
    setIsEditing(false);
    setSuccess('The company details were updated.');
  };

  const includesTax = company?.pricesIncludeTax !== false;
  const switchPricing = async () => {
    const next = !includesTax;
    const ok = await confirm({
      title: next ? 'Prices include tax' : 'Prices before tax',
      message: next
        ? 'Every product price will be what the customer pays, tax included. The tax comes out of it at the till, so a tax change moves your margin, not the price.\n\nThe prices already set stay the same numbers, so customers will pay them as they are, without tax added on top.'
        : 'Every product price will be the price before tax, and the till will add the tax on top.\n\nThe prices already set stay the same numbers, so customers will pay more than now: the price plus its tax.',
      confirmText: 'Yes, switch',
      danger: true,
    });
    if (!ok) return;
    setPricingBusy(true);
    setError(null);
    const response = await updateCompanyDetailsService({
      pricesIncludeTax: next,
    });
    setPricingBusy(false);
    if (response.error) return setError(response.error);
    setCompany((c) => ({ ...c, pricesIncludeTax: next }));
    setSuccess(
      next
        ? 'Prices now include tax. Tills pick this up when they next load products.'
        : 'Prices are now before tax. Tills pick this up when they next load products.'
    );
  };

  if (loadError && !company) {
    return (
      <div className="flex flex-col items-center gap-3 text-sm">
        <ErrorInterface error={loadError} />
        <Button
          onClick={() => setAttempt((a) => a + 1)}
          text="Try again"
          buttonStyle="px-4"
        />
      </div>
    );
  }
  if (!company) return <Spinner />;

  const currency = company.currency
    ? `${company.currency.name} (${company.currency.code}${company.currency.symbol ? `, ${company.currency.symbol}` : ''})`
    : '';

  return (
    <div className="flex flex-col gap-6 text-text-gray w-full">
      <div className="flex flex-row items-center justify-between gap-4 flex-wrap border-b border-gray-border pb-5">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-text-black">
            {company.name}
          </h2>
          <span className="text-sm">{company.email}</span>
        </div>
        {canEdit && !isEditing && (
          <Button
            onClick={startEditing}
            text="Edit Company"
            icon={FaEdit}
            buttonStyle="px-4"
          />
        )}
      </div>

      {isEditing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleOpenConfirm();
          }}
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <FormField
            id="name"
            label="Business Name"
            value={form.name}
            onChange={handleFieldChange}
          />
          <FormField
            id="email"
            label="Business Email"
            type="email"
            value={form.email}
            onChange={handleFieldChange}
          />
          <FormField
            id="phoneNumber"
            label="Phone Number"
            value={form.phoneNumber}
            placeholder={PHONE_PLACEHOLDER}
            hint={<PhoneHint />}
            onChange={handleFieldChange}
          />
          <FormField
            id="businessType"
            label="Business Type"
            value={form.businessType}
            placeholder="e.g. Restaurant, Retail, Pharmacy"
            onChange={handleFieldChange}
          />
          <label
            htmlFor="numberOfEmployees"
            className="text-sm font-semibold text-text-gray"
          >
            Number of Employees
            <select
              id="numberOfEmployees"
              value={form.numberOfEmployees}
              onChange={(e) =>
                handleFieldChange('numberOfEmployees', e.target.value)
              }
              className={inputClass}
            >
              <option value="">Not set</option>
              {EMPLOYEE_RANGES.map((range) => (
                <option key={range} value={range}>
                  {range}
                </option>
              ))}
            </select>
          </label>
          <label
            htmlFor="address"
            className="text-sm font-semibold text-text-gray md:col-span-2"
          >
            Address
            <textarea
              id="address"
              rows={2}
              value={form.address}
              onChange={(e) => handleFieldChange('address', e.target.value)}
              className={inputClass}
            />
          </label>
          <div className="md:col-span-2">
            <InfoRow label="Currency (cannot be changed)" value={currency} />
          </div>
          <button type="submit" className="hidden" aria-hidden="true" />
        </form>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <InfoRow label="Business Name" value={company.name} />
          <InfoRow label="Business Email" value={company.email} />
          <InfoRow label="Phone Number" value={company.phoneNumber} />
          <InfoRow label="Business Type" value={company.businessType} />
          <InfoRow
            label="Number of Employees"
            value={company.numberOfEmployees}
          />
          <InfoRow label="Currency" value={currency} />
          <div className="md:col-span-2">
            <InfoRow label="Address" value={company.address} />
          </div>
          <InfoRow
            label="Customer Since"
            value={formatDate(company.createdAt)}
          />
        </div>
      )}

      <CompanyLogo
        logo={company.logo || null}
        onSaved={(logo) => setCompany((prev) => ({ ...prev, logo }))}
      />
      <CompanyBrands />

      <section className="flex flex-col gap-2 border-t border-gray-border pt-5">
        <h3 className="text-sm font-semibold text-text-black">
          Prices and tax
        </h3>
        <div className="flex flex-row items-center justify-between gap-4 flex-wrap">
          <p className="text-sm max-w-xl">
            {includesTax
              ? 'Product prices include tax: the customer pays the price set, and the tax comes out of it. A tax change moves your margin, not the price.'
              : "Product prices are before tax: the till adds each branch's tax on top, so a tax change moves the price the customer pays."}
          </p>
          {canEdit && (
            <Button
              onClick={switchPricing}
              text={
                pricingBusy
                  ? 'Switching...'
                  : includesTax
                    ? 'Switch to prices before tax'
                    : 'Switch to prices with tax'
              }
              loading={pricingBusy}
              buttonStyle="px-4 bg-gray-shadow5 text-text-black hover:bg-gray-shadow4"
            />
          )}
        </div>
      </section>

      {!canEdit && (
        <p className="text-xs italic text-text-gray">
          Only the super admin can change the company details.
        </p>
      )}

      {error && <ErrorInterface error={error} />}

      {isEditing && (
        <div className="flex flex-row justify-center items-center gap-6">
          <Button
            onClick={handleOpenConfirm}
            text="Save Changes"
            buttonStyle="px-5"
          />
          <Button
            onClick={() => {
              setIsEditing(false);
              setError(null);
            }}
            text="Cancel"
            buttonStyle="bg-gray-shadow5 text-text-black hover:bg-gray-shadow4 px-5"
          />
        </div>
      )}

      {confirming && (
        <div className="inset-0 z-50 flex justify-center items-center fixed bg-black bg-opacity-80">
          <WarningModal
            title="Update Company Information"
            message={
              changesContact
                ? `To change the ${[
                    contactChanges.email && 'email',
                    contactChanges.phoneNumber && 'phone number',
                  ]
                    .filter(Boolean)
                    .join(
                      ' and '
                    )}, we will send a code to the current business email (${company.email})${
                    contactChanges.email ? ' and one to the new email' : ''
                  }${contactChanges.phoneNumber ? ' and, when possible, one by SMS to the new number' : ''}. Continue?`
                : 'Are you sure you want to update the company details?'
            }
            onClose={() => setConfirming(false)}
            onClick={handleSave}
            button1Text="Yes, Update"
            button2Text="No, Cancel"
            button1Style="text-white hover:bg-blue-shadow5 rounded-md px-4 py-2"
            button2Style="bg-gray-shadow5 text-text-black hover:bg-gray-shadow4 rounded-md px-4 py-2"
            loading={saving}
            loadingText="Updating..."
          />
        </div>
      )}

      {verification && (
        <ContactCodes
          sentTo={verification.sentTo}
          currentLabel="business email"
          onConfirm={confirmCompanyContactChangeService}
          onResend={async () => {
            const response = await sendCodes(verification.contact);
            if (!response.error) {
              setVerification((v) => ({ ...v, sentTo: response.data.sentTo }));
            }
            return response;
          }}
          onVerified={handleVerified}
          onClose={() => setVerification(null)}
        />
      )}

      {confirmModal}

      {success && (
        <div className="inset-0 z-50 flex justify-center items-center fixed bg-black bg-opacity-80">
          <SuccessModal
            title="Success"
            message={success}
            onClose={() => setSuccess(null)}
            buttonText="OK"
            buttonStyle="text-white bg-brand-blue hover:bg-blue-shadow5 rounded-md px-4 py-2"
          />
        </div>
      )}
    </div>
  );
};

export default CompanyInformation;
