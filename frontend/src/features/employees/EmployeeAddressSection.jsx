import { Input } from '@/components/ui/input';
import { Field } from './EmployeeFormField';
import {
  getControlClass,
  selectBaseClass,
  textareaBaseClass,
} from './employeeFormStyles';

export function EmployeeAddressSection({
  formData,
  fieldErrors,
  stateOptions = [],
  cityOptions = [],
  isEditing,
  isContractor = false,
  onFieldInput,
  onStateChange,
  onValidateField,
}) {
  return (
    <div className="border-t border-border pt-5">
      <h4 className="mb-4 text-sm font-semibold text-foreground">
        Address &amp; Experience
      </h4>

      <div className="grid gap-5 md:grid-cols-2">
        <Field
          label="Permanent Address"
          htmlFor="emp-perm-addr"
          required={!isContractor}
          error={fieldErrors.permanentAddress}
        >
          <textarea
            id="emp-perm-addr"
            rows={2}
            value={formData.permanentAddress}
            aria-invalid={Boolean(fieldErrors.permanentAddress)}
            onChange={(e) => onFieldInput('permanentAddress', e.target.value)}
            onBlur={() => onValidateField('permanentAddress')}
            disabled={!isEditing}
            placeholder="Permanent residential address"
            className={getControlClass(
              textareaBaseClass,
              Boolean(fieldErrors.permanentAddress)
            )}
          />
        </Field>

        <Field
          label="Local Address"
          htmlFor="emp-local-addr"
          required={!isContractor}
          error={fieldErrors.localAddress}
        >
          <textarea
            id="emp-local-addr"
            rows={2}
            value={formData.localAddress}
            aria-invalid={Boolean(fieldErrors.localAddress)}
            onChange={(e) => onFieldInput('localAddress', e.target.value)}
            onBlur={() => onValidateField('localAddress')}
            disabled={!isEditing}
            placeholder="Current local address"
            className={getControlClass(
              textareaBaseClass,
              Boolean(fieldErrors.localAddress)
            )}
          />
        </Field>
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-3">
        <Field
          label="State"
          htmlFor="emp-state"
          required={!isContractor}
          error={fieldErrors.state}
        >
          <select
            id="emp-state"
            value={formData.state}
            aria-invalid={Boolean(fieldErrors.state)}
            onChange={(e) => onStateChange(e.target.value)}
            onBlur={() => onValidateField('state')}
            disabled={!isEditing}
            className={getControlClass(
              selectBaseClass,
              Boolean(fieldErrors.state)
            )}
          >
            <option value="">Select state...</option>
            {formData.state && !stateOptions.includes(formData.state) && (
              <option value={formData.state}>{formData.state}</option>
            )}
            {stateOptions.map((stateName) => (
              <option key={stateName} value={stateName}>
                {stateName}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="City"
          htmlFor="emp-city"
          required={!isContractor}
          error={fieldErrors.city}
        >
          <select
            id="emp-city"
            value={formData.city}
            aria-invalid={Boolean(fieldErrors.city)}
            onChange={(e) => onFieldInput('city', e.target.value)}
            onBlur={() => onValidateField('city')}
            disabled={!isEditing || !formData.state}
            className={getControlClass(
              selectBaseClass,
              Boolean(fieldErrors.city)
            )}
          >
            <option value="">
              {formData.state ? 'Select city...' : 'Select state first'}
            </option>
            {cityOptions.map((cityName) => (
              <option key={cityName} value={cityName}>
                {cityName}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="PIN Code"
          htmlFor="emp-pin"
          required={!isContractor}
          hint="6 digits"
          error={fieldErrors.pin}
        >
          <Input
            id="emp-pin"
            maxLength={6}
            inputMode="numeric"
            value={formData.pin}
            aria-invalid={Boolean(fieldErrors.pin)}
            onChange={(e) =>
              onFieldInput('pin', e.target.value.replace(/\D/g, '').slice(0, 6))
            }
            onBlur={() => onValidateField('pin')}
            disabled={!isEditing}
            placeholder="395006"
            className={getControlClass(
              'h-10 font-mono',
              Boolean(fieldErrors.pin)
            )}
          />
        </Field>
      </div>

      <div className="mt-5">
        <Field
          label="Experience / Work History"
          htmlFor="emp-exp"
          hint="Optional"
          error={fieldErrors.experienceHistory}
        >
          <textarea
            id="emp-exp"
            rows={2}
            value={formData.experienceHistory}
            aria-invalid={Boolean(fieldErrors.experienceHistory)}
            onChange={(e) => onFieldInput('experienceHistory', e.target.value)}
            onBlur={() => onValidateField('experienceHistory')}
            disabled={!isEditing}
            placeholder="Previous work experience, skills, or remarks"
            className={getControlClass(
              textareaBaseClass,
              Boolean(fieldErrors.experienceHistory)
            )}
          />
        </Field>
      </div>
    </div>
  );
}
