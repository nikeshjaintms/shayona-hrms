import { Input } from '@/components/ui/input';
import { EmployeeAddressSection } from './EmployeeAddressSection';
import { Field } from './EmployeeFormField';
import { getControlClass, selectBaseClass } from './employeeFormStyles';
import { isContractorCategory } from './employeeOptions';

export function PersonalDetailsTab({
  formData,
  fieldErrors,
  masterOptions,
  contractors = [],
  cityOptions,
  isEditing,
  onFieldInput,
  onDateChange,
  onStateChange,
  onCompositeSelect,
  onContractorSelect,
  onValidateField,
}) {
  const isContractor = isContractorCategory(formData.categoryId);
  const categoryOptions = masterOptions.categories || [];
  const genderOptions = masterOptions.genderOptions || [];
  const qualificationOptions = masterOptions.qualifications || [];
  const stateOptions = masterOptions.stateOptions || [];
  return (
    <div className="space-y-6 rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
      <div>
        <h3 className="text-base font-semibold text-foreground">
          Basic Information
        </h3>
        <p className="text-xs text-muted-foreground">
          {isContractor
            ? 'Contractor worker — only Category, Contractor, Employee / User Code, Full Name, Father’s Name, and Mobile Number are required here, along with Department & Job and Shift & Weekly Off.'
            : 'Employee identity, contact details, and government IDs.'}
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <Field
          label="Category"
          htmlFor="emp-cat"
          required
          error={fieldErrors.categoryId}
        >
          <select
            id="emp-cat"
            value={formData.categoryId}
            aria-invalid={Boolean(fieldErrors.categoryId)}
            onChange={(e) =>
              onCompositeSelect(
                'categoryId',
                'categoryName',
                categoryOptions,
                e.target.value
              )
            }
            disabled={!isEditing}
            className={getControlClass(
              selectBaseClass,
              Boolean(fieldErrors.categoryId)
            )}
          >
            {formData.categoryId &&
              !categoryOptions.some((opt) => opt.id === formData.categoryId) && (
                <option value={formData.categoryId}>
                  {formData.categoryName || formData.categoryId}
                </option>
              )}
            {categoryOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.id}
              </option>
            ))}
          </select>
        </Field>

        {isContractor && (
          <Field
            label="Contractor"
            htmlFor="emp-contractor"
            required
            hint="From Contractor Master"
            error={fieldErrors.contractorId}
          >
            <select
              id="emp-contractor"
              value={formData.contractorId || ''}
              aria-invalid={Boolean(fieldErrors.contractorId)}
              onChange={(e) => onContractorSelect(e.target.value)}
              onBlur={() => onValidateField('contractorId')}
              disabled={!isEditing}
              className={getControlClass(
                selectBaseClass,
                Boolean(fieldErrors.contractorId)
              )}
            >
              <option value="">Select contractor...</option>
              {formData.contractorId &&
                !contractors.some((c) => c.id === formData.contractorId) && (
                  <option value={formData.contractorId}>
                    {formData.contractorName ||
                      `Contractor #${formData.contractorId}`}
                  </option>
                )}
              {contractors.map((con) => (
                <option key={con.id} value={con.id}>
                  {con.contractorCode} - {con.contractorName}
                </option>
              ))}
            </select>
          </Field>
        )}

        <Field
          label="Employee / User Code"
          htmlFor="emp-code"
          required
          error={fieldErrors.employeeCode}
        >
          <Input
            id="emp-code"
            value={formData.employeeCode}
            aria-invalid={Boolean(fieldErrors.employeeCode)}
            onChange={(e) => onFieldInput('employeeCode', e.target.value)}
            onBlur={() => onValidateField('employeeCode')}
            disabled={!isEditing}
            placeholder="e.g. 0001"
            className={getControlClass(
              'h-10 font-mono font-semibold',
              Boolean(fieldErrors.employeeCode)
            )}
          />
        </Field>

        <Field label="Full Name" htmlFor="emp-name" required error={fieldErrors.name}>
          <Input
            id="emp-name"
            value={formData.name}
            aria-invalid={Boolean(fieldErrors.name)}
            onChange={(e) => onFieldInput('name', e.target.value)}
            onBlur={() => onValidateField('name')}
            disabled={!isEditing}
            placeholder="Employee full name"
            className={getControlClass('h-10', Boolean(fieldErrors.name))}
          />
        </Field>

        {!isContractor && (
          <Field
            label="Short Tag / Code Alias"
            htmlFor="emp-alias"
            hint="Optional"
            error={fieldErrors.codeAlias}
          >
            <Input
              id="emp-alias"
              value={formData.codeAlias}
              aria-invalid={Boolean(fieldErrors.codeAlias)}
              onChange={(e) => onFieldInput('codeAlias', e.target.value)}
              onBlur={() => onValidateField('codeAlias')}
              disabled={!isEditing}
              placeholder="Optional short tag"
              className={getControlClass('h-10', Boolean(fieldErrors.codeAlias))}
            />
          </Field>
        )}

        <Field
          label="Father's Name"
          htmlFor="emp-father"
          required
          error={fieldErrors.fatherName}
        >
          <Input
            id="emp-father"
            value={formData.fatherName}
            aria-invalid={Boolean(fieldErrors.fatherName)}
            onChange={(e) => onFieldInput('fatherName', e.target.value)}
            onBlur={() => onValidateField('fatherName')}
            disabled={!isEditing}
            placeholder="Father's full name"
            className={getControlClass('h-10', Boolean(fieldErrors.fatherName))}
          />
        </Field>

        {!isContractor && (
          <>
            <Field
              label="Date of Birth"
              htmlFor="emp-dob"
              required
              error={fieldErrors.dateOfBirth}
            >
              <Input
                id="emp-dob"
                type="date"
                value={formData.dateOfBirth}
                aria-invalid={Boolean(fieldErrors.dateOfBirth)}
                onChange={(e) =>
                  onDateChange('dateOfBirth', 'dateOfBirthEnabled', e.target.value)
                }
                onBlur={() => onValidateField('dateOfBirth')}
                disabled={!isEditing}
                className={getControlClass('h-10', Boolean(fieldErrors.dateOfBirth))}
              />
            </Field>

            <Field label="Gender" required error={fieldErrors.sex}>
              <div className="grid h-10 grid-cols-2 gap-2 rounded-lg border border-input bg-[#f8fcfe] p-1">
                {genderOptions.map((opt) => {
                  const selected = formData.sex === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={!isEditing}
                      onClick={() => onFieldInput('sex', opt.value)}
                      className={
                        selected
                          ? 'cursor-pointer rounded-md bg-card text-xs font-semibold text-primary shadow-xs disabled:cursor-not-allowed'
                          : 'cursor-pointer rounded-md text-xs font-medium text-muted-foreground hover:text-foreground disabled:cursor-not-allowed'
                      }
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </Field>

            <Field
              label="Email Address"
              htmlFor="emp-email"
              required
              error={fieldErrors.email}
            >
              <Input
                id="emp-email"
                type="email"
                value={formData.email}
                aria-invalid={Boolean(fieldErrors.email)}
                onChange={(e) => onFieldInput('email', e.target.value)}
                onBlur={() => onValidateField('email')}
                disabled={!isEditing}
                placeholder="name@shayonaglass.com"
                className={getControlClass('h-10', Boolean(fieldErrors.email))}
              />
            </Field>
          </>
        )}

        <Field
          label="Mobile Number"
          htmlFor="emp-mob"
          required
          hint="10 digits"
          error={fieldErrors.mobile}
        >
          <Input
            id="emp-mob"
            maxLength={10}
            inputMode="numeric"
            value={formData.mobile}
            aria-invalid={Boolean(fieldErrors.mobile)}
            onChange={(e) =>
              onFieldInput('mobile', e.target.value.replace(/\D/g, '').slice(0, 10))
            }
            onBlur={() => onValidateField('mobile')}
            disabled={!isEditing}
            placeholder="9876543210"
            className={getControlClass('h-10', Boolean(fieldErrors.mobile))}
          />
        </Field>

        {!isContractor && (
          <>
            <Field
              label="Qualification"
              htmlFor="emp-qual"
              required
              error={fieldErrors.qualification}
            >
              <select
                id="emp-qual"
                value={formData.qualification}
                aria-invalid={Boolean(fieldErrors.qualification)}
                onChange={(e) => onFieldInput('qualification', e.target.value)}
                onBlur={() => onValidateField('qualification')}
                disabled={!isEditing}
                className={getControlClass(
                  selectBaseClass,
                  Boolean(fieldErrors.qualification)
                )}
              >
                <option value="">Select qualification...</option>
                {formData.qualification &&
                  !qualificationOptions.includes(formData.qualification) && (
                    <option value={formData.qualification}>
                      {formData.qualification}
                    </option>
                  )}
                {qualificationOptions.map((qual) => (
                  <option key={qual} value={qual}>
                    {qual}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              label="Aadhaar Number"
              htmlFor="emp-aadhaar"
              required
              hint="12 digits"
              error={fieldErrors.aadhaarNo}
            >
              <Input
                id="emp-aadhaar"
                maxLength={12}
                inputMode="numeric"
                value={formData.aadhaarNo}
                aria-invalid={Boolean(fieldErrors.aadhaarNo)}
                onChange={(e) =>
                  onFieldInput(
                    'aadhaarNo',
                    e.target.value.replace(/\D/g, '').slice(0, 12)
                  )
                }
                onBlur={() => onValidateField('aadhaarNo')}
                disabled={!isEditing}
                placeholder="123456789012"
                className={getControlClass(
                  'h-10 font-mono',
                  Boolean(fieldErrors.aadhaarNo)
                )}
              />
            </Field>

            <Field
              label="PAN Number"
              htmlFor="emp-pan"
              required
              hint="ABCDE1234F"
              error={fieldErrors.panNo}
            >
              <Input
                id="emp-pan"
                maxLength={10}
                value={formData.panNo}
                aria-invalid={Boolean(fieldErrors.panNo)}
                onChange={(e) =>
                  onFieldInput(
                    'panNo',
                    e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
                  )
                }
                onBlur={() => onValidateField('panNo')}
                disabled={!isEditing}
                placeholder="ABCDE1234F"
                className={getControlClass(
                  'h-10 font-mono uppercase',
                  Boolean(fieldErrors.panNo)
                )}
              />
            </Field>
          </>
        )}
      </div>

      {!isContractor && (
        <EmployeeAddressSection
          formData={formData}
          fieldErrors={fieldErrors}
          stateOptions={stateOptions}
          cityOptions={cityOptions}
          isEditing={isEditing}
          isContractor={isContractor}
          onFieldInput={onFieldInput}
          onStateChange={onStateChange}
          onValidateField={onValidateField}
        />
      )}
    </div>
  );
}
