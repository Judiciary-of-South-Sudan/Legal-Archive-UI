import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Upload, Gavel } from 'lucide-react';
import { useCreateJudgment } from '@/hooks/useJudgments';
import { CitationSearch } from '@/components/CitationSearch';
import { toast } from 'sonner';
import { checkRequired, finishDocumentSave } from '@/lib/documentSave';
import apiClient from '@/lib/apiClient';
import { ApiResponse, CreateJudgmentRequest, Judgment } from '@/types/api';
import { useTranslation } from 'react-i18next';
import SourceFields from '@/components/admin/SourceFields';

const AdminUploadJudgment: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const createMutation = useCreateJudgment();

  const [formData, setFormData] = useState({
    caseName: '',
    caseNumber: '',
    courtName: '',
    courtLevel: 'High Court',
    judges: '',
    judgmentDate: '',
    caseType: '',
    verdict: '',
    summary: '',
    tags: '',
    parties: '',
    fullText: '',
    coram: '',
    headnotes: '',
    legalPrinciples: '',
    citedLaws: [] as string[],
    citedCases: [] as string[],
    jurisdiction: 'South Sudan',
    language: 'English',
    sourceUrl: '',
    sourceProvenance: '',
  });

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [savingAction, setSavingAction] = useState<'DRAFT' | 'UNDER_REVIEW' | null>(null);
  const isUploading = savingAction !== null;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSelectChange = (name: string, value: string) => {
    setFormData({ ...formData, [name]: value });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) setPdfFile(e.target.files[0]);
  };

  const handleSave = async (status: 'DRAFT' | 'UNDER_REVIEW') => {
    if (!checkRequired([['Case name', formData.caseName], ['Court name', formData.courtName]])) return;
    // The DOM input is the source of truth: if it holds a file React state missed, use it.
    const file = pdfFile ?? fileInputRef.current?.files?.[0] ?? null;
    if (file && !pdfFile) setPdfFile(file);
    setSavingAction(status);

    try {
      const payload: CreateJudgmentRequest = {
        caseName: formData.caseName,
        caseNumber: formData.caseNumber || undefined,
        courtName: formData.courtName,
        courtLevel: formData.courtLevel,
        judges: formData.judges ? formData.judges.split(',').map(s => s.trim()).filter(Boolean) : undefined,
        judgmentDate: formData.judgmentDate || undefined,
        caseType: formData.caseType || undefined,
        verdict: formData.verdict || undefined,
        summary: formData.summary || undefined,
        tags: formData.tags ? formData.tags.split(',').map(s => s.trim()).filter(Boolean) : undefined,
        parties: formData.parties || undefined,
        fullText: formData.fullText || undefined,
        coram: formData.coram || undefined,
        headnotes: formData.headnotes || undefined,
        legalPrinciples: formData.legalPrinciples ? formData.legalPrinciples.split(',').map((s: string) => s.trim()).filter(Boolean) : undefined,
        citedLaws: formData.citedLaws.length ? formData.citedLaws : undefined,
        citedCases: formData.citedCases.length ? formData.citedCases : undefined,
        jurisdiction: formData.jurisdiction,
        language: formData.language,
        sourceUrl: formData.sourceUrl || undefined,
        sourceProvenance: formData.sourceProvenance || undefined,
        verificationStatus: status,
      };

      const created = await createMutation.mutateAsync(payload) as Judgment;

      const next = await finishDocumentSave({
        id: created.id,
        collection: 'judgments',
        editPath: `/admin/edit-judgment/${created.id}`,
        doneTo: '/admin/dashboard',
        status,
        uploadPdf: file ? () => {
          const fd = new FormData();
          fd.append('file', file);
          return apiClient.post<ApiResponse<Judgment>>(`/upload/judgment/${created.id}`, fd, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
        } : undefined,
      });
      navigate(next);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      toast.error(error?.response?.data?.message || 'Failed to upload judgment');
    } finally {
      setSavingAction(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold">{t('admin.upload.judgment_title')}</h1>
          <p className="text-muted-foreground">{t('admin.upload.judgment_subtitle')}</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t('admin.upload.judgment_details')}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={e => e.preventDefault()} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <Label htmlFor="caseName">{t('admin.form.case_name_required')}</Label>
                  <Input id="caseName" name="caseName" value={formData.caseName} onChange={handleInputChange} required />
                </div>

                <div>
                  <Label htmlFor="caseNumber">{t('admin.form.case_number')}</Label>
                  <Input id="caseNumber" name="caseNumber" value={formData.caseNumber} onChange={handleInputChange} />
                </div>

                <div>
                  <Label htmlFor="courtName">{t('admin.form.court_name_required')}</Label>
                  <Input id="courtName" name="courtName" value={formData.courtName} onChange={handleInputChange} required />
                </div>

                <div>
                  <Label htmlFor="courtLevel">{t('admin.form.court_level')}</Label>
                  <Select value={formData.courtLevel} onValueChange={(v) => handleSelectChange('courtLevel', v)}>
                    <SelectTrigger id="courtLevel"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Supreme Court">Supreme Court</SelectItem>
                      <SelectItem value="Court of Appeal">Court of Appeal</SelectItem>
                      <SelectItem value="High Court">High Court</SelectItem>
                      <SelectItem value="County Court">County Court</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="judges">{t('admin.form.judges_hint')}</Label>
                  <Input id="judges" name="judges" value={formData.judges} onChange={handleInputChange} />
                </div>

                <div>
                  <Label htmlFor="judgmentDate">{t('admin.form.judgment_date')}</Label>
                  <Input id="judgmentDate" name="judgmentDate" type="date" value={formData.judgmentDate} onChange={handleInputChange} />
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="summary">{t('admin.form.summary')}</Label>
                  <Textarea id="summary" name="summary" value={formData.summary} onChange={handleInputChange} rows={4} />
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="parties">{t('admin.form.parties')}</Label>
                  <Input id="parties" name="parties" value={formData.parties} onChange={handleInputChange} />
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="fullText">{t('admin.form.full_text')}</Label>
                  <Textarea id="fullText" name="fullText" value={formData.fullText} onChange={handleInputChange} rows={6} />
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="coram">Coram</Label>
                  <Input id="coram" name="coram" value={formData.coram} onChange={handleInputChange}
                    placeholder="e.g., Justice Majok, Justice Deng" />
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="headnotes">Headnotes</Label>
                  <Textarea id="headnotes" name="headnotes" value={formData.headnotes} onChange={handleInputChange} rows={3}
                    placeholder="Key legal points from this judgment…" />
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="legalPrinciples">Legal Principles (comma-separated)</Label>
                  <Input id="legalPrinciples" name="legalPrinciples" value={formData.legalPrinciples} onChange={handleInputChange}
                    placeholder="e.g., Presumption of innocence, Right to fair trial" />
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="tags">{t('admin.form.tags_hint')}</Label>
                  <Input id="tags" name="tags" value={formData.tags} onChange={handleInputChange} />
                </div>

                <div>
                  <Label>{t('admin.form.cited_laws')}</Label>
                  <CitationSearch
                    type="law"
                    value={formData.citedLaws}
                    onChange={ids => setFormData(prev => ({ ...prev, citedLaws: ids }))}
                  />
                </div>

                <div>
                  <Label>{t('admin.form.cited_cases')}</Label>
                  <CitationSearch
                    type="judgment"
                    value={formData.citedCases}
                    onChange={ids => setFormData(prev => ({ ...prev, citedCases: ids }))}
                  />
                </div>

                <SourceFields sourceUrl={formData.sourceUrl} sourceProvenance={formData.sourceProvenance}
                  onChange={handleInputChange} className="md:col-span-2" />

                <div className="md:col-span-2">
                  <Label htmlFor="pdfFile">{t('admin.form.pdf_document')}</Label>
                  <div className="mt-2">
                    <Input id="pdfFile" ref={fileInputRef} type="file" accept=".pdf" onChange={handleFileChange} className="cursor-pointer" />
                    {pdfFile && (
                      <div className="mt-2 flex items-center text-sm text-muted-foreground">
                        <Gavel className="h-4 w-4 mr-2" />
                        {pdfFile.name} ({(pdfFile.size / 1024 / 1024).toFixed(2)} MB)
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex gap-4">
                <Button type="button" variant="outline" disabled={isUploading}
                  onClick={() => handleSave('DRAFT')}>
                  {savingAction === 'DRAFT' ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{t('admin.form.uploading')}</>
                  ) : (
                    <><Upload className="mr-2 h-4 w-4" />Save as Draft</>
                  )}
                </Button>
                <Button type="button" disabled={isUploading}
                  onClick={() => handleSave('UNDER_REVIEW')}>
                  {savingAction === 'UNDER_REVIEW' ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{t('admin.form.uploading')}</>
                  ) : (
                    <>Submit for Review</>
                  )}
                </Button>
                <Button type="button" variant="outline" onClick={() => navigate('/admin/dashboard')}>
                  {t('admin.form.cancel')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
};

export default AdminUploadJudgment;
